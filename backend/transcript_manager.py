"""
Transcript manager: handles token stabilization and the stable/partial split.

Implements the "AI agent typing" effect:
  - Stable text: finalized, high-confidence words shown in solid white.
  - Partial text: in-flight, lower-confidence preview shown dimmed/animated.

WebSocket message protocol:
  { "type": "partial",  "text": "...", "stable": "...", "session_id": "..." }
  { "type": "final",    "text": "...", "session_id": "..." }
  { "type": "cleared",  "session_id": "..." }
"""

import logging
from config import config, TranscriptConfig

logger = logging.getLogger(__name__)


class TranscriptManager:
    """
    Maintains the running transcript state for a single session.

    Call `process_segments()` with the raw segment list from Whisper.
    It returns a list of WebSocket message dicts to send to the frontend.
    """

    def __init__(
        self,
        cfg: TranscriptConfig | None = None,
        session_id: str = "default",
    ):
        self._cfg = cfg or config.transcript
        self._session_id = session_id

        # Full stable transcript accumulated so far
        self._stable_text: str = ""

        # Number of characters in stable text (used for incremental updates)
        self._stable_char_count: int = 0

    # ------------------------------------------------------------------
    # Public API
    # ------------------------------------------------------------------

    def process_segments(self, segments: list[dict], force_stable: bool = False) -> list[dict]:
        """
        Convert raw Whisper segment dicts into WebSocket messages.
        
        If force_stable is True, all words are treated as stable (final).

        Returns a list of messages to send to the frontend, in order.
        Typically: zero or more "partial" messages, then one "final" message.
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
                logger.debug("Skipping high no-speech segment: '%s'", text)
                continue
            if avg_logprob < config.model.log_prob_threshold:
                logger.debug("Skipping low-logprob segment: '%s'", text)
                continue

            words = seg.get("words", [])

            # Split words into stable and partial
            stable_words, partial_words = self._split_stable_partial(words, text, force_stable)

            stable_new = " ".join(w["word"].strip() for w in stable_words).strip()
            partial_new = " ".join(w["word"].strip() for w in partial_words).strip()

            # Emit partial preview if there are unstable words mid-segment
            if partial_words and stable_words:
                messages.append(self._make_partial_msg(stable_new, partial_new))

            # Finalize the segment — append stable portion to running transcript
            if stable_new:
                if self._stable_text:
                    self._stable_text += " " + stable_new
                else:
                    self._stable_text = stable_new

                messages.append(self._make_final_msg(stable_new))
                logger.debug(
                    "Finalized: '%s' | Running: '%s...'",
                    stable_new,
                    self._stable_text[-60:],
                )

            elif text and not stable_words:
                # All words are unstable — treat as full partial
                messages.append(self._make_partial_msg("", text))

        return messages

    def get_full_transcript(self) -> str:
        """Return the complete stable transcript accumulated so far."""
        return self._stable_text

    def clear(self) -> dict:
        """Reset transcript and return a 'cleared' message."""
        self._stable_text = ""
        self._stable_char_count = 0
        return {"type": "cleared", "session_id": self._session_id}

    # ------------------------------------------------------------------
    # Private helpers
    # ------------------------------------------------------------------

    def _split_stable_partial(
        self, words: list[dict], fallback_text: str, force_stable: bool = False
    ) -> tuple[list[dict], list[dict]]:
        """
        Split word list into stable (high-confidence) and partial (low-confidence).

        If no word-level timestamps are available, falls back to treating
        the last N words as partial.
        """
        if force_stable:
            if not words:
                all_words = fallback_text.split()
                return [{"word": w, "probability": 1.0} for w in all_words], []
            return words, []

        if not words:
            # No word timestamps — use simple heuristic
            all_words = fallback_text.split()
            n_partial = min(self._cfg.partial_preview_words, len(all_words))
            stable_strs = all_words[:-n_partial] if n_partial else all_words
            partial_strs = all_words[-n_partial:] if n_partial else []
            # Wrap as minimal dicts
            stable = [{"word": w, "probability": 1.0} for w in stable_strs]
            partial = [{"word": w, "probability": 0.5} for w in partial_strs]
            return stable, partial

        stable: list[dict] = []
        partial: list[dict] = []

        for w in words:
            if w.get("probability", 1.0) >= self._cfg.unstable_confidence_threshold:
                stable.append(w)
            else:
                partial.append(w)

        return stable, partial

    def _make_partial_msg(self, stable: str, partial: str) -> dict:
        return {
            "type": "partial",
            "stable": (self._stable_text + (" " + stable if stable else "")).strip(),
            "partial": partial,
            "session_id": self._session_id,
        }

    def _make_final_msg(self, text: str) -> dict:
        return {
            "type": "final",
            "text": text,
            "full_transcript": self._stable_text,
            "session_id": self._session_id,
        }
