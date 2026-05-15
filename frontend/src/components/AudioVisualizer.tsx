/**
 * AudioVisualizer.tsx
 * Animated waveform bars that pulse with the microphone volume level.
 * Shows a subtle idle animation when not recording.
 */

"use client";

import { useEffect, useRef } from "react";

interface AudioVisualizerProps {
  volumeLevel: number; // 0.0 – 1.0
  isActive: boolean;
  barCount?: number;
}

export default function AudioVisualizer({
  volumeLevel,
  isActive,
  barCount = 32,
}: AudioVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef<number | null>(null);
  const barsRef = useRef<number[]>(Array(barCount).fill(0));
  const timeRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const draw = () => {
      timeRef.current += 0.05;
      const { width, height } = canvas;
      ctx.clearRect(0, 0, width, height);

      const barW = width / barCount - 2;
      const midY = height / 2;

      for (let i = 0; i < barCount; i++) {
        let targetH: number;

        if (isActive) {
          // Organic randomness weighted by volume
          const noise = Math.sin(timeRef.current * 3 + i * 0.5) * 0.3 + 0.7;
          targetH = volumeLevel * height * 0.85 * noise;
          // Ensure minimum bar height when active
          targetH = Math.max(3, targetH);
        } else {
          // Idle: slow gentle sine wave
          const idleAmp = height * 0.08;
          targetH = idleAmp * (0.5 + 0.5 * Math.sin(timeRef.current + i * 0.4));
        }

        // Smooth interpolation
        barsRef.current[i] += (targetH - barsRef.current[i]) * 0.25;
        const h = barsRef.current[i];

        // Gradient: cyan → violet based on index
        const t = i / barCount;
        const r = Math.round(100 + t * 155);
        const g = Math.round(220 - t * 160);
        const b = Math.round(255);
        const alpha = isActive ? 0.9 : 0.35;

        ctx.fillStyle = `rgba(${r},${g},${b},${alpha})`;
        const x = i * (barW + 2) + 1;
        const roundR = Math.min(barW / 2, 3);

        // Rounded rect bar
        ctx.beginPath();
        ctx.moveTo(x + roundR, midY - h / 2);
        ctx.lineTo(x + barW - roundR, midY - h / 2);
        ctx.arcTo(x + barW, midY - h / 2, x + barW, midY - h / 2 + roundR, roundR);
        ctx.lineTo(x + barW, midY + h / 2 - roundR);
        ctx.arcTo(x + barW, midY + h / 2, x + barW - roundR, midY + h / 2, roundR);
        ctx.lineTo(x + roundR, midY + h / 2);
        ctx.arcTo(x, midY + h / 2, x, midY + h / 2 - roundR, roundR);
        ctx.lineTo(x, midY - h / 2 + roundR);
        ctx.arcTo(x, midY - h / 2, x + roundR, midY - h / 2, roundR);
        ctx.closePath();
        ctx.fill();
      }

      animRef.current = requestAnimationFrame(draw);
    };

    draw();
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, [isActive, volumeLevel, barCount]);

  return (
    <canvas
      ref={canvasRef}
      width={360}
      height={80}
      className="audio-visualizer-canvas"
      aria-hidden="true"
    />
  );
}
