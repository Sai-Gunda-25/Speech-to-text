/**
 * StatusBadge.tsx
 * Shows connection and model status in the top bar.
 */

"use client";

import { WSStatus } from "@/hooks/useWebSocket";

interface StatusBadgeProps {
  wsStatus: WSStatus;
  modelName?: string;
}

const STATUS_CONFIG: Record<WSStatus, { label: string; color: string; pulse: boolean }> = {
  connected:    { label: "Connected",    color: "#22c55e", pulse: false },
  connecting:   { label: "Connecting…",  color: "#f59e0b", pulse: true  },
  disconnected: { label: "Offline",      color: "#6b7280", pulse: false },
  error:        { label: "Error",        color: "#ef4444", pulse: true  },
};

export default function StatusBadge({ wsStatus, modelName }: StatusBadgeProps) {
  const { label, color, pulse } = STATUS_CONFIG[wsStatus];

  return (
    <div className="status-badge">
      <span
        className={`status-dot ${pulse ? "status-dot-pulse" : ""}`}
        style={{ backgroundColor: color }}
      />
      <span className="status-label" style={{ color }}>
        {label}
      </span>
      {modelName && wsStatus === "connected" && (
        <span className="model-label">{modelName.split("/").pop()}</span>
      )}
    </div>
  );
}
