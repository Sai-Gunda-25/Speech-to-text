"""
Transcription engine wrapping faster-whisper.
Handles model loading, streaming inference, and segment output.
"""

import logging
import time
import os
import numpy as np
from faster_whisper import WhisperModel
from faster_whisper.transcribe import Segment

from config import config, ModelConfig

logger = logging.getLogger(__name__)


class TranscriptionEngine:
    """
    Wraps faster-whisper WhisperModel with sensible defaults for real-time
    streaming transcription.

    Usage:
        engine = TranscriptionEngine()
        engine.load()
        result = engine.transcribe(audio_np)
    """

    def __init__(self, model_cfg: ModelConfig | None = None):
        self._cfg = model_cfg or config.model
        self._model: WhisperModel | None = None

    # ------------------------------------------------------------------
    # Lifecycle
    # ------------------------------------------------------------------

    def load(self) -> None:
        """Load the Whisper model into memory. Call once at startup."""
        logger.info(
            "Loading model '%s' on device='%s' compute_type='%s' ...",
            self._cfg.model_name,
            self._cfg.device,
            self._cfg.compute_type,
        )
        
        # Ensure models directory exists
        os.makedirs(self._cfg.models_dir, exist_ok=True)
        
        t0 = time.perf_counter()
        self._model = WhisperModel(
            self._cfg.model_name,
            device=self._cfg.device,
            compute_type=self._cfg.compute_type,
            download_root=self._cfg.models_dir,
            cpu_threads=self._cfg.cpu_threads,
        )
        elapsed = time.perf_counter() - t0
        logger.info("Model loaded in %.2fs (saved in %s)", elapsed, self._cfg.models_dir)

    def unload(self) -> None:
        """Release the model from memory."""
        self._model = None
        logger.info("Model unloaded.")

    @property
    def is_loaded(self) -> bool:
        return self._model is not None

    # ------------------------------------------------------------------
    # Transcription
    # ------------------------------------------------------------------

    def process_segments(
        self, 
        segments: list[dict], 
        force_stable: bool = False
    ) -> list[dict]:
        """
        Convert raw Whisper segment dicts into WebSocket messages.
        
        - force_stable: Treat all words as high-confidence (final).
        """
        if not segments:
            return []

        messages: list[dict] = []

        for seg in segments:
            text = seg.get("text", "").strip()
            no_speech_prob = seg.get("no_speech_prob", 0.0)
            avg_logprob = seg.get("avg_logprob", -1.0)

            # Skip empty or likely-hallucinated segments
            if not text:
                continue
            if no_speech_prob > config.model.no_speech_threshold:
                continue
            if avg_logprob < config.model.log_prob_threshold:
                continue

            words = seg.get("words", [])

            # Split words into stable and partial
            stable_words, partial_words = self._split_stable_partial(words, text, force_stable)

            stable_new = " ".join(w["word"].strip() for w in stable_words).strip()
            partial_new = " ".join(w["word"].strip() for w in partial_words).strip()

            # Finalizing a segment — update internal state
            if stable_words and partial_words:
                messages.append(self._make_partial_msg(stable_new, partial_new))

            if stable_new:
                if self._stable_text:
                    self._stable_text += " " + stable_new
                else:
                    self._stable_text = stable_new

                messages.append(self._make_final_msg(stable_new))
                logger.debug("Finalized: '%s'", stable_new)
            elif text and not stable_words:
                messages.append(self._make_partial_msg("", text))

        return messages

    def transcribe(
        self,
        audio: np.ndarray,
        prompt: str | None = None,
    ) -> list[dict]:
        """
        Transcribe a numpy audio array (float32, 16kHz mono).

        Returns a list of segment dicts:
            [
                {
                    "text": "Hello everyone",
                    "start": 0.0,
                    "end": 1.2,
                    "words": [
                        {"word": "Hello", "start": 0.0, "end": 0.5, "probability": 0.98},
                        ...
                    ],
                    "no_speech_prob": 0.02,
                    "avg_logprob": -0.15,
                }
            ]
        """
        if self._model is None:
            raise RuntimeError("Model not loaded. Call load() first.")

        if audio is None or len(audio) == 0:
            return []

        # Ensure float32
        if audio.dtype != np.float32:
            audio = audio.astype(np.float32)

        t0 = time.perf_counter()
        segments_gen, info = self._model.transcribe(
            audio,
            language=self._cfg.language,
            beam_size=self._cfg.beam_size,
            log_prob_threshold=self._cfg.log_prob_threshold,
            no_speech_threshold=self._cfg.no_speech_threshold,
            word_timestamps=True,
            initial_prompt=prompt,
            temperature=0,
            compression_ratio_threshold=2.4,
            condition_on_previous_text=False,
            suppress_blank=True,
        )

        results: list[dict] = []
        for seg in segments_gen:
            words = []
            if seg.words:
                for w in seg.words:
                    words.append({
                        "word": w.word,
                        "start": round(w.start, 3),
                        "end": round(w.end, 3),
                        "probability": round(w.probability, 3),
                    })

            results.append({
                "text": seg.text.strip(),
                "start": round(seg.start, 3),
                "end": round(seg.end, 3),
                "words": words,
                "no_speech_prob": round(seg.no_speech_prob, 3),
                "avg_logprob": round(seg.avg_logprob, 3),
            })

        elapsed_ms = (time.perf_counter() - t0) * 1000
        total_text = " ".join(r["text"] for r in results)
        logger.debug("Transcribed %.2fs audio in %.1fms → '%s'",
                     len(audio) / 16000, elapsed_ms, total_text[:80])

        return results
