"""
Audio processor: bridges the WebSocket binary stream → VAD → Whisper.

Each WebSocket session gets its own AudioProcessor instance.
The processor:
  1. Receives raw PCM16 bytes from the browser.
  2. Converts to float32 numpy.
  3. Feeds frames through Silero VAD.
  4. On speech segment completion, dispatches to Whisper.
  5. Returns transcript results via an async callback.
"""

import asyncio
import logging
import numpy as np
from typing import Callable, Awaitable

from config import config, AudioConfig
from vad import SileroVAD
from transcription_engine import TranscriptionEngine
from transcript_manager import TranscriptManager

logger = logging.getLogger(__name__)


# Type alias for the async callback that sends results back over WebSocket
TranscriptCallback = Callable[[dict], Awaitable[None]]


class AudioProcessor:
    """
    Per-session audio processing pipeline.

    Instantiate once per WebSocket connection. Call `process_bytes()` for
    each incoming binary WebSocket message. Call `close()` on disconnect.
    """

    def __init__(
        self,
        engine: TranscriptionEngine,
        vad: SileroVAD,
        callback: TranscriptCallback,
        audio_cfg: AudioConfig | None = None,
        session_id: str = "default",
    ):
        self._engine = engine
        self._vad = vad
        self._callback = callback
        self._cfg = audio_cfg or config.audio
        self._session_id = session_id
        self._transcript_mgr = TranscriptManager()

        # Reset VAD state for this new session
        self._vad.reset()

        # Background task queue for Whisper inference
        # (keeps the WebSocket receive loop non-blocking)
        self._inference_queue: asyncio.Queue[tuple[np.ndarray, bool]] = asyncio.Queue()
        self._worker_task: asyncio.Task | None = None
        self._realtime_task: asyncio.Task | None = None

    # ------------------------------------------------------------------
    # Lifecycle
    # ------------------------------------------------------------------

    async def start(self) -> None:
        """Start the background inference worker."""
        self._worker_task = asyncio.create_task(
            self._inference_worker(), name=f"inference-{self._session_id}"
        )
        logger.info("AudioProcessor started (session=%s)", self._session_id)

    async def close(self) -> None:
        """Flush pending audio and shut down."""
        if self._realtime_task:
            self._realtime_task.cancel()

        if not self._worker_task:
            return

        # Flush any remaining speech in the VAD buffer
        leftover = self._vad.flush()
        if leftover is not None and len(leftover) > 0:
            await self._inference_queue.put((leftover, True))

        # Wait for inference queue to drain
        await self._inference_queue.join()

        if self._worker_task:
            self._worker_task.cancel()
            try:
                await self._worker_task
            except asyncio.CancelledError:
                pass

        self._worker_task = None
        logger.info("AudioProcessor closed (session=%s)", self._session_id)

    # ------------------------------------------------------------------
    # Main entry point
    # ------------------------------------------------------------------

    async def process_bytes(self, raw_bytes: bytes) -> None:
        """
        Convert incoming PCM16 bytes → float32 → VAD.
        Called from the WebSocket receive loop for each binary message.
        """
        audio_f32 = self._pcm16_to_float32(raw_bytes)

        # Run VAD
        segments = self._vad.process_chunk(audio_f32)

        # Enqueue detected speech segments for Whisper inference
        for segment in segments:
            await self._inference_queue.put((segment, True))

    # ------------------------------------------------------------------
    # Background inference worker
    # ------------------------------------------------------------------

    async def _inference_worker(self) -> None:
        """
        Runs in the background, pulling speech segments off the queue
        and running Whisper inference asynchronously.
        """
        loop = asyncio.get_event_loop()
        while True:
            try:
                audio_segment, is_final = await self._inference_queue.get()
                
                try:
                    # Run Whisper inference
                    results = await loop.run_in_executor(
                        None, self._engine.transcribe, audio_segment
                    )

                    # Process results through transcript manager
                    messages = self._transcript_mgr.process_segments(
                        results, 
                        force_stable=is_final
                    )
                    
                    for msg in messages:
                        await self._callback(msg)

                except Exception as exc:
                    logger.error("Inference error (session=%s): %s", self._session_id, exc)
                finally:
                    self._inference_queue.task_done()

            except asyncio.CancelledError:
                break

    # ------------------------------------------------------------------
    # Audio conversion
    # ------------------------------------------------------------------

    # Audio conversion
    # ------------------------------------------------------------------

    @staticmethod
    def _pcm16_to_float32(raw_bytes: bytes) -> np.ndarray:
        """
        Convert raw PCM16 (int16, little-endian) bytes to float32 [-1.0, 1.0].
        This is the native format captured by AudioWorklet in the browser.
        """
        pcm_int16 = np.frombuffer(raw_bytes, dtype=np.int16)
        return pcm_int16.astype(np.float32) / 32768.0
