/**
 * TranscriptDisplay.tsx
 * Renders the real-time transcript with the "AI agent typing" effect:
 *   - Stable text: solid white, fully committed
 *   - Partial text: dimmed + animated cursor, showing live inference
 */

"use client";

import { useEffect, useRef } from "react";

interface TranscriptDisplayProps {
  stableText: string;
  partialText: string;
  isListening: boolean;
}

export default function TranscriptDisplay({
  stableText,
  partialText,
  isListening,
}: TranscriptDisplayProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom as text grows
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [stableText, partialText]);

  const isEmpty = !stableText && !partialText;

  return (
    <div className="transcript-container">
      {isEmpty ? (
        <div className="transcript-placeholder">
          {isListening ? (
            <span className="listening-hint">Listening… start speaking</span>
          ) : (
            <span className="idle-hint">Press the microphone to begin</span>
          )}
        </div>
      ) : (
        <div className="transcript-text">
          {/* Stable committed text */}
          {stableText && (
            <span className="stable">{stableText}</span>
          )}

          {/* Space between stable and partial */}
          {stableText && partialText && <span> </span>}

          {/* Partial / in-flight preview */}
          {partialText && (
            <span className="partial">
              {partialText}
              <span className="cursor" aria-hidden="true" />
            </span>
          )}

          {/* Blinking cursor when listening but no partial yet */}
          {isListening && !partialText && stableText && (
            <span className="cursor-only" aria-hidden="true" />
          )}
        </div>
      )}
      <div ref={bottomRef} />
    </div>
  );
}
