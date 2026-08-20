import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "VoiceScript — Offline Real-Time Speech to Text",
  description:
    "Fully offline, GPU-accelerated, real-time speech-to-text system powered by faster-whisper, Silero VAD, and FastAPI. No API keys required.",
  keywords: ["speech to text", "offline STT", "whisper", "real-time transcription", "voice recognition"],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={inter.variable}>
      <body>{children}</body>
    </html>
  );
}
