/**
 * useWebSocket.ts
 * Manages the WebSocket connection to the FastAPI backend.
 * Handles connect, reconnect, send, and message dispatch.
 */

import { useCallback, useEffect, useRef, useState } from "react";

export type WSStatus = "connecting" | "connected" | "disconnected" | "error";

export interface TranscriptMessage {
  type: "ready" | "partial" | "final" | "cleared" | "error" | "full_transcript";
  // partial
  stable?: string;
  partial?: string;
  // final
  text?: string;
  full_transcript?: string;
  // ready
  model?: string;
  session_id?: string;
  // error
  message?: string;
}

interface UseWebSocketOptions {
  url: string;
  onMessage: (msg: TranscriptMessage) => void;
  reconnectDelay?: number;
  maxReconnectAttempts?: number;
}

export function useWebSocket({
  url,
  onMessage,
  reconnectDelay = 2000,
  maxReconnectAttempts = 5,
}: UseWebSocketOptions) {
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectCount = useRef(0);
  const reconnectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [status, setStatus] = useState<WSStatus>("disconnected");

  const connectRef = useRef<() => void>(() => {});

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;

    setStatus("connecting");
    const ws = new WebSocket(url);
    wsRef.current = ws;

    ws.onopen = () => {
      setStatus("connected");
      reconnectCount.current = 0;
    };

    ws.onclose = () => {
      setStatus("disconnected");
      wsRef.current = null;
      // Auto-reconnect
      if (reconnectCount.current < maxReconnectAttempts) {
        reconnectCount.current++;
        reconnectTimer.current = setTimeout(() => connectRef.current(), reconnectDelay);
      }
    };

    ws.onerror = () => {
      setStatus("error");
    };

    ws.onmessage = (event) => {
      try {
        const msg: TranscriptMessage = JSON.parse(event.data);
        onMessage(msg);
      } catch {
        // ignore malformed frames
      }
    };
  }, [url, onMessage, reconnectDelay, maxReconnectAttempts]);

  useEffect(() => {
    connectRef.current = connect;
  }, [connect]);

  const disconnect = useCallback(() => {
    if (reconnectTimer.current) clearTimeout(reconnectTimer.current);
    reconnectCount.current = maxReconnectAttempts; // prevent auto-reconnect
    wsRef.current?.close();
    wsRef.current = null;
    setStatus("disconnected");
  }, [maxReconnectAttempts]);

  const sendBinary = useCallback((data: ArrayBuffer) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(data);
    }
  }, []);

  const sendCommand = useCallback((command: string, payload?: object) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ command, ...payload }));
    }
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (reconnectTimer.current) clearTimeout(reconnectTimer.current);
      wsRef.current?.close();
    };
  }, []);

  return { status, connect, disconnect, sendBinary, sendCommand };
}
