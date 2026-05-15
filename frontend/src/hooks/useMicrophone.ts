/**
 * useMicrophone.ts
 * Captures microphone audio at 16kHz mono PCM16 via AudioWorklet
 * and streams raw binary frames to the WebSocket.
 *
 * AudioWorklet approach: runs in a dedicated audio thread for
 * ultra-low latency, no dropped frames.
 */

import { useCallback, useRef, useState } from "react";

export type MicStatus = "idle" | "requesting" | "active" | "error";

interface UseMicrophoneOptions {
  /** Called with each raw PCM16 ArrayBuffer chunk */
  onAudioChunk: (data: ArrayBuffer) => void;
  /** Desired sample rate (must match Whisper: 16000) */
  sampleRate?: number;
}

export function useMicrophone({
  onAudioChunk,
  sampleRate = 16000,
}: UseMicrophoneOptions) {
  const [status, setStatus] = useState<MicStatus>("idle");
  const [volumeLevel, setVolumeLevel] = useState(0);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const workletNodeRef = useRef<AudioWorkletNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animFrameRef = useRef<number | null>(null);

  // -----------------------------------------------------------------------
  // Worklet processor inline (injected as a Blob URL)
  // -----------------------------------------------------------------------
  const WORKLET_CODE = `
class PCM16Processor extends AudioWorkletProcessor {
  constructor() {
    super();
    this._buffer = [];
    this._targetSize = 512; // samples per chunk
  }

  process(inputs) {
    const input = inputs[0];
    if (!input || !input[0]) return true;

    const samples = input[0]; // Float32Array
    for (let i = 0; i < samples.length; i++) {
      this._buffer.push(samples[i]);
    }

    while (this._buffer.length >= this._targetSize) {
      const chunk = this._buffer.splice(0, this._targetSize);
      // Convert float32 → int16
      const pcm16 = new Int16Array(chunk.length);
      for (let i = 0; i < chunk.length; i++) {
        const s = Math.max(-1, Math.min(1, chunk[i]));
        pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
      }
      this.port.postMessage(pcm16.buffer, [pcm16.buffer]);
    }
    return true;
  }
}
registerProcessor('pcm16-processor', PCM16Processor);
`;

  const start = useCallback(async () => {
    try {
      setStatus("requesting");

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          sampleRate,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;

      const ctx = new AudioContext({ sampleRate });
      audioCtxRef.current = ctx;

      // Create Worklet from inline blob
      const blob = new Blob([WORKLET_CODE], { type: "application/javascript" });
      const workletUrl = URL.createObjectURL(blob);
      await ctx.audioWorklet.addModule(workletUrl);
      URL.revokeObjectURL(workletUrl);

      const source = ctx.createMediaStreamSource(stream);

      // Volume analyser for the waveform UI
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyserRef.current = analyser;
      source.connect(analyser);

      // Audio worklet for PCM capture
      const workletNode = new AudioWorkletNode(ctx, "pcm16-processor");
      workletNodeRef.current = workletNode;
      workletNode.port.onmessage = (e: MessageEvent<ArrayBuffer>) => {
        onAudioChunk(e.data);
      };
      source.connect(workletNode);

      // Volume level loop
      const dataArr = new Uint8Array(analyser.frequencyBinCount);
      const updateVolume = () => {
        analyser.getByteTimeDomainData(dataArr);
        let sum = 0;
        for (let i = 0; i < dataArr.length; i++) {
          const v = (dataArr[i] - 128) / 128;
          sum += v * v;
        }
        const rms = Math.sqrt(sum / dataArr.length);
        setVolumeLevel(Math.min(1, rms * 5));
        animFrameRef.current = requestAnimationFrame(updateVolume);
      };
      updateVolume();

      setStatus("active");
    } catch (err) {
      console.error("Microphone error:", err);
      setStatus("error");
    }
  }, [onAudioChunk, sampleRate]);

  const stop = useCallback(() => {
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    workletNodeRef.current?.disconnect();
    workletNodeRef.current = null;
    analyserRef.current?.disconnect();
    analyserRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    audioCtxRef.current?.close();
    audioCtxRef.current = null;
    setVolumeLevel(0);
    setStatus("idle");
  }, []);

  return { status, volumeLevel, start, stop };
}
