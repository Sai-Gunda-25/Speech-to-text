/**
 * MicButton.tsx
 * Large animated microphone button with radial pulse on active state.
 */

"use client";

interface MicButtonProps {
  isListening: boolean;
  isConnected: boolean;
  onClick: () => void;
}

export default function MicButton({ isListening, isConnected, onClick }: MicButtonProps) {
  return (
    <button
      id="mic-button"
      onClick={onClick}
      disabled={!isConnected}
      aria-label={isListening ? "Stop recording" : "Start recording"}
      className={`mic-button ${isListening ? "mic-button-active" : "mic-button-idle"} ${!isConnected ? "mic-button-disabled" : ""}`}
    >
      {/* Pulse rings */}
      {isListening && (
        <>
          <span className="pulse-ring pulse-ring-1" />
          <span className="pulse-ring pulse-ring-2" />
        </>
      )}

      {/* Mic icon */}
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="currentColor"
        className="mic-icon"
        aria-hidden="true"
      >
        {isListening ? (
          /* Stop icon */
          <rect x="6" y="6" width="12" height="12" rx="2" />
        ) : (
          /* Mic icon */
          <>
            <path d="M12 1a4 4 0 0 1 4 4v6a4 4 0 0 1-8 0V5a4 4 0 0 1 4-4z" />
            <path d="M19 10a7 7 0 0 1-14 0H3a9 9 0 0 0 8 8.94V21H9v2h6v-2h-2v-2.06A9 9 0 0 0 21 10h-2z" />
          </>
        )}
      </svg>
    </button>
  );
}
