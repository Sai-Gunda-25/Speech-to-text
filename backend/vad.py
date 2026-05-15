"""
Silero VAD wrapper for real-time voice activity detection.
Processes 30ms frames at 16kHz and maintains a state machine
to detect speech/silence transitions.
"""

import logging
import numpy as np
import torch
import time
from collections import deque

from config import config, VADConfig

logger = logging.getLogger(__name__)

# Silero VAD requires fixed frame sizes at 16kHz:
#   512 samples = 32ms  ← we use this
#   256 samples = 16ms
SILERO_FRAME_SIZE = 512   # samples @ 16kHz


class VADState:
    SILENCE = "silence"
    SPEECH = "speech"


class SileroVAD:
    """
    Real-time VAD using Silero VAD model.

    Maintains:
    - A pre-speech ring buffer to capture audio before speech onset.
    - A speech buffer accumulating detected speech frames.
    - A state machine (SILENCE ↔ SPEECH).

    Call `process_chunk(pcm_float32_array)` repeatedly.
    It yields complete speech segments ready for Whisper.
    """

    def __init__(self, vad_cfg: VADConfig | None = None):
        self._cfg = vad_cfg or config.vad
        self._model: torch.nn.Module | None = None
        self._state = VADState.SILENCE
        self._silence_counter = 0
        self._speech_frame_counter = 0

        # Pre-speech buffer (ring buffer of frames)
        self._pre_buffer: deque[np.ndarray] = deque(
            maxlen=self._cfg.pre_speech_buffer_frames
        )

        # Active speech accumulation buffer
        self._speech_buffer: list[np.ndarray] = []

        # Leftover samples from previous chunk (for alignment to frame size)
        self._remainder: np.ndarray = np.array([], dtype=np.float32)

    # ------------------------------------------------------------------
    # Lifecycle
    # ------------------------------------------------------------------

    def load(self) -> None:
        """Download/load Silero VAD model. Call once at startup."""
        logger.info("Loading Silero VAD model ...")
        # Use torch.hub — model is cached locally after first download.
        self._model, _ = torch.hub.load(
            repo_or_dir="snakers4/silero-vad",
            model="silero_vad",
            force_reload=False,
            verbose=False,
        )
        self._model.eval()
        logger.info("Silero VAD model loaded.")

    def reset(self) -> None:
        """Reset VAD state (call between sessions/users)."""
        self._state = VADState.SILENCE
        self._silence_counter = 0
        self._speech_frame_counter = 0
        self._pre_buffer.clear()
        self._speech_buffer.clear()
        self._remainder = np.array([], dtype=np.float32)
        if self._model is not None:
            self._model.reset_states()

    # ------------------------------------------------------------------
    # Core processing
    # ------------------------------------------------------------------

    def process_chunk(self, audio_chunk: np.ndarray) -> list[np.ndarray]:
        """
        Feed raw audio (float32, 16kHz mono) into the VAD.

        Returns a list of complete speech segments (each as a float32 array)
        that are ready for Whisper transcription.

        A segment is returned when:
        - `silence_frames_to_end` consecutive silent frames follow a speech period.
        - OR the speech buffer exceeds `max_speech_frames`.
        """
        if self._model is None:
            raise RuntimeError("VAD not loaded. Call load() first.")

        completed_segments: list[np.ndarray] = []

        # Prepend any leftover samples from previous call
        audio = np.concatenate([self._remainder, audio_chunk])

        t0 = time.perf_counter()
        # Slice into Silero-compatible fixed-size frames
        n_frames = len(audio) // SILERO_FRAME_SIZE
        self._remainder = audio[n_frames * SILERO_FRAME_SIZE:]

        for i in range(n_frames):
            frame = audio[i * SILERO_FRAME_SIZE: (i + 1) * SILERO_FRAME_SIZE]
            prob = self._get_speech_prob(frame)
            segment = self._update_state(frame, prob)
            if segment is not None:
                completed_segments.append(segment)
        return completed_segments

    def flush(self) -> np.ndarray | None:
        """
        Force-flush whatever is in the speech buffer.
        Call this when the WebSocket disconnects mid-utterance.
        """
        if self._speech_buffer:
            segment = self._build_segment()
            self.reset()
            return segment
        self.reset()
        return None

    # ------------------------------------------------------------------
    # Private helpers
    # ------------------------------------------------------------------

    def _get_speech_prob(self, frame: np.ndarray) -> float:
        """Run Silero VAD inference on a single frame."""
        tensor = torch.from_numpy(frame)
        with torch.no_grad():
            prob = self._model(tensor, 16000).item()
        return prob

    def is_speech_active(self) -> bool:
        """Check if VAD currently detects speech."""
        return self._state == VADState.SPEECH

    def get_current_speech(self) -> np.ndarray | None:
        """
        Return the current accumulated speech buffer without clearing it.
        Useful for real-time partial transcription.
        """
        if self._state == VADState.SPEECH and self._speech_buffer:
            return self._build_segment()
        return None

    def _update_state(
        self, frame: np.ndarray, prob: float
    ) -> np.ndarray | None:
        """
        Advance the VAD state machine. Returns a completed speech segment
        when one is detected, else None.
        """
        if self._state == VADState.SILENCE:
            # Keep the pre-speech buffer rolling
            self._pre_buffer.append(frame)

            if prob >= self._cfg.speech_threshold:
                # Transition SILENCE → SPEECH
                self._state = VADState.SPEECH
                self._silence_counter = 0
                self._speech_frame_counter = 0
                # Seed speech buffer with pre-speech frames
                self._speech_buffer = list(self._pre_buffer)
                self._pre_buffer.clear()
                logger.debug("VAD: speech start (prob=%.2f)", prob)

        else:  # SPEECH state
            self._speech_buffer.append(frame)
            self._speech_frame_counter += 1

            if prob < self._cfg.silence_threshold:
                self._silence_counter += 1
            else:
                self._silence_counter = 0

            # End-of-speech: enough silence detected
            if self._silence_counter >= self._cfg.silence_frames_to_end:
                logger.debug(
                    "VAD: speech end (%d frames, %.2fs)",
                    self._speech_frame_counter,
                    self._speech_frame_counter * SILERO_FRAME_SIZE / 16000,
                )
                segment = self._build_segment()
                self._state = VADState.SILENCE
                self._silence_counter = 0
                self._speech_frame_counter = 0
                self._speech_buffer = []
                return segment

            # Safety valve: force flush if buffer gets too long
            if self._speech_frame_counter >= self._cfg.max_speech_frames:
                logger.warning("VAD: max speech duration reached, force-flushing.")
                segment = self._build_segment()
                self._speech_buffer = []
                self._speech_frame_counter = 0
                return segment

        return None

    def _build_segment(self) -> np.ndarray:
        """Concatenate speech buffer frames into a single array."""
        return np.concatenate(self._speech_buffer).astype(np.float32)
