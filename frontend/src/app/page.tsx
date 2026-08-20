"use client";

import { useCallback, useState, useRef } from "react";
import { useWebSocket, TranscriptMessage } from "@/hooks/useWebSocket";
import { useMicrophone } from "@/hooks/useMicrophone";
import TranscriptDisplay from "@/components/TranscriptDisplay";
import AudioVisualizer from "@/components/AudioVisualizer";
import MicButton from "@/components/MicButton";
import StatusBadge from "@/components/StatusBadge";

const WS_URL = "ws://localhost:8000/ws";

export default function Home() {
  // Transcript state
  const [stableText, setStableText] = useState("");
  const [partialText, setPartialText] = useState("");
  const [modelName, setModelName] = useState<string | undefined>();
  const [isListening, setIsListening] = useState(false);

  // Stats
  const [wordCount, setWordCount] = useState(0);
  const sessionStartRef = useRef<number | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);


  // WebSocket message handler
  const handleMessage = useCallback((msg: TranscriptMessage) => {
    switch (msg.type) {
      case "ready":
        setModelName(msg.model);
        break;

      case "partial":
        setStableText(msg.stable ?? "");
        setPartialText(msg.partial ?? "");
        break;

      case "final":
        setStableText(msg.full_transcript ?? "");
        setPartialText("");
        setWordCount((msg.full_transcript ?? "").split(/\s+/).filter(Boolean).length);
        break;

      case "cleared":
        setStableText("");
        setPartialText("");
        setWordCount(0);
        break;
    }
  }, []);

  const { status: wsStatus, connect, disconnect, sendBinary, sendCommand } = useWebSocket({
    url: WS_URL,
    onMessage: handleMessage,
  });

  const { status: micStatus, volumeLevel, start: startMic, stop: stopMic } = useMicrophone({
    onAudioChunk: sendBinary,
  });

  // Toggle recording
  const handleToggleMic = useCallback(async () => {
    if (isListening) {
      // Stop
      stopMic();
      setIsListening(false);
      setPartialText("");
      if (timerRef.current) clearInterval(timerRef.current);
    } else {
      // Ensure WebSocket is connected first
      if (wsStatus !== "connected") {
        connect();
        // Small delay to let connection establish
        await new Promise((r) => setTimeout(r, 800));
      }
      await startMic();
      setIsListening(true);
      sessionStartRef.current = Date.now();
      timerRef.current = setInterval(() => {
        setElapsedSec(Math.floor((Date.now() - (sessionStartRef.current ?? Date.now())) / 1000));
      }, 1000);
    }
  }, [isListening, wsStatus, connect, startMic, stopMic]);

  // Connect on mount
  const hasConnected = useRef(false);
  if (!hasConnected.current) {
    hasConnected.current = true;
    // Delay to avoid SSR issues
    if (typeof window !== "undefined") {
      setTimeout(connect, 300);
    }
  }

  // Clear transcript
  const handleClear = useCallback(() => {
    sendCommand("clear");
    setStableText("");
    setPartialText("");
    setWordCount(0);
    setElapsedSec(0);
    sessionStartRef.current = null;
  }, [sendCommand]);

  // Copy transcript
  const handleCopy = useCallback(() => {
    navigator.clipboard.writeText(stableText + (partialText ? " " + partialText : ""));
  }, [stableText, partialText]);

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m}:${sec.toString().padStart(2, "0")}`;
  };

  const isConnected = wsStatus === "connected";
  const hasContent = Boolean(stableText || partialText);

  return (
    <main className="app-root">
      {/* ── Background orbs ── */}
      <div className="bg-orb bg-orb-1" aria-hidden="true" />
      <div className="bg-orb bg-orb-2" aria-hidden="true" />
      <div className="bg-orb bg-orb-3" aria-hidden="true" />

      {/* ── Top bar ── */}
      <header className="top-bar">
        <div className="brand">
          <span className="brand-icon" aria-hidden="true">🎙</span>
          <span className="brand-name">VoiceScript</span>
          <span className="brand-tag">Offline AI</span>
        </div>
        <div className="top-bar-actions">
          <a className="claims-nav-link" href="/bulk-claims">
            Bulk Claims
          </a>
          <StatusBadge wsStatus={wsStatus} modelName={modelName} />
        </div>
      </header>

      {/* ── Hero section ── */}
      <section className="hero">
        <h1 className="hero-title">
          Real-Time Speech
          <span className="hero-title-accent"> to Text</span>
        </h1>
        <p className="hero-subtitle">
          100% offline · No API keys · GPU-accelerated · Instant transcription
        </p>
      </section>

      {/* ── Visualizer + Mic button ── */}
      <section className="controls-section" aria-label="Recording controls">
        <div className="visualizer-wrap">
          <AudioVisualizer
            volumeLevel={volumeLevel}
            isActive={isListening}
          />
        </div>

        <MicButton
          isListening={isListening}
          isConnected={isConnected}
          onClick={handleToggleMic}
        />

        {isListening && (
          <div className="recording-info" aria-live="polite">
            <span className="rec-dot" aria-hidden="true" />
            <span>REC {formatTime(elapsedSec)}</span>
          </div>
        )}

        {!isConnected && !isListening && (
          <p className="connect-hint">
            {wsStatus === "connecting" ? "Connecting to backend…" : "Backend offline — start the Python server first"}
          </p>
        )}
      </section>

      {/* ── Transcript area ── */}
      <section className="transcript-section" aria-label="Live transcript">
        <div className="transcript-header">
          <span className="transcript-title">Transcript</span>
          <div className="transcript-actions">
            {hasContent && (
              <>
                <button
                  id="copy-btn"
                  className="action-btn"
                  onClick={handleCopy}
                  aria-label="Copy transcript"
                  title="Copy"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></svg>
                  Copy
                </button>
                <button
                  id="clear-btn"
                  className="action-btn action-btn-danger"
                  onClick={handleClear}
                  aria-label="Clear transcript"
                  title="Clear"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14H6L5 6" /><path d="M10 11v6M14 11v6" /><path d="M9 6V4h6v2" /></svg>
                  Clear
                </button>
              </>
            )}
          </div>
        </div>

        <TranscriptDisplay
          stableText={stableText}
          partialText={partialText}
          isListening={isListening}
        />

        {/* Stats bar */}
        {hasContent && (
          <div className="stats-bar">
            <span>{wordCount} words</span>
            {elapsedSec > 0 && <span>{formatTime(elapsedSec)} recorded</span>}
          </div>
        )}
      </section>

      {/* ── Footer ── */}
      <footer className="app-footer">
        <span>Powered by </span>
        <span className="footer-tech">faster-whisper</span>
        <span> · </span>
        <span className="footer-tech">Silero VAD</span>
        <span> · </span>
        <span className="footer-tech">FastAPI</span>
      </footer>
    </main>
  );
}
