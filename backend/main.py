"""
FastAPI WebSocket server — entry point for the offline STT backend.

Startup sequence:
  1. Load Silero VAD model (shared across all sessions).
  2. Load Whisper transcription engine (shared, GPU-resident).
  3. Accept WebSocket connections at /ws.
  4. Each connection gets its own AudioProcessor instance.

WebSocket protocol:
  - Client → Server: binary frames of PCM16 audio (16kHz mono).
  - Server → Client: JSON text frames with transcript updates.

JSON message types sent to client:
  { "type": "ready" }                          — server is ready
  { "type": "partial", "stable": "...", "partial": "..." }
  { "type": "final",   "text": "...", "full_transcript": "..." }
  { "type": "error",   "message": "..." }
  { "type": "cleared" }
"""

import asyncio
import json
import logging
import uuid
from contextlib import asynccontextmanager

import uvicorn
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

from config import config
from transcription_engine import TranscriptionEngine
from vad import SileroVAD
from audio_processor import AudioProcessor

# ---------------------------------------------------------------------------
# Logging
# ---------------------------------------------------------------------------

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    datefmt="%H:%M:%S",
)
logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Shared resources (loaded once at startup)
# ---------------------------------------------------------------------------

_engine: TranscriptionEngine | None = None
_vad_factory: SileroVAD | None = None  # Template — each session clones state


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Load heavy models on startup; release on shutdown."""
    global _engine, _vad_factory

    logger.info("=== Offline STT Server Starting ===")
    logger.info("Model:  %s", config.model.model_name)
    logger.info("Device: %s  |  Compute: %s", config.model.device, config.model.compute_type)

    # Load Silero VAD
    _vad_factory = SileroVAD()
    _vad_factory.load()

    # Load Whisper engine
    _engine = TranscriptionEngine()
    _engine.load()

    logger.info("=== Server Ready — accepting connections ===")
    yield

    # Cleanup
    if _engine:
        _engine.unload()
    logger.info("=== Server Shutdown ===")


# ---------------------------------------------------------------------------
# FastAPI app
# ---------------------------------------------------------------------------

app = FastAPI(
    title="Offline Real-Time STT",
    description="Fully local speech-to-text streaming via WebSocket",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=config.server.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------------------------------------------------------------------
# Health check
# ---------------------------------------------------------------------------

@app.get("/health")
async def health():
    return {
        "status": "ok",
        "model": config.model.model_name,
        "device": config.model.device,
        "model_loaded": _engine.is_loaded if _engine else False,
    }


# ---------------------------------------------------------------------------
# WebSocket endpoint
# ---------------------------------------------------------------------------

@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    session_id = str(uuid.uuid4())[:8]
    logger.info("Client connected (session=%s)", session_id)

    # Per-session VAD (each session has its own state)
    session_vad = SileroVAD()
    session_vad._model = _vad_factory._model  # share the loaded model weights
    session_vad.reset()

    # Async callback: sends JSON messages to the frontend
    async def send_transcript(msg: dict) -> None:
        try:
            await websocket.send_text(json.dumps(msg))
        except Exception:
            pass  # client disconnected mid-send

    # Create per-session audio processor
    processor = AudioProcessor(
        engine=_engine,
        vad=session_vad,
        callback=send_transcript,
        session_id=session_id,
    )
    await processor.start()

    # Signal readiness to the client
    await websocket.send_text(json.dumps({
        "type": "ready",
        "session_id": session_id,
        "model": config.model.model_name,
    }))

    try:
        while True:
            # Receive either binary audio or text control messages
            message = await websocket.receive()

            if "bytes" in message and message["bytes"]:
                # Binary audio frame (PCM16)
                await processor.process_bytes(message["bytes"])

            elif "text" in message and message["text"]:
                # Text control messages from the client
                try:
                    ctrl = json.loads(message["text"])
                    cmd = ctrl.get("command", "")

                    if cmd == "clear":
                        msg = processor._transcript_mgr.clear()
                        await send_transcript(msg)

                    elif cmd == "stop":
                        # Explicitly flush the VAD and wait for inference to finish
                        await processor.close()
                        # Send a final 'session_ended' message if needed, 
                        # or the client can just wait for the last 'final' message.
                        await send_transcript({
                            "type": "final",
                            "text": "",
                            "full_transcript": processor._transcript_mgr.get_full_transcript(),
                            "session_id": session_id,
                            "is_complete": True
                        })

                except json.JSONDecodeError:
                    pass

    except WebSocketDisconnect:
        logger.info("Client disconnected (session=%s)", session_id)
    except Exception as exc:
        logger.error("Session error (session=%s): %s", session_id, exc, exc_info=True)
        try:
            await websocket.send_text(json.dumps({
                "type": "error",
                "message": str(exc),
            }))
        except Exception:
            pass
    finally:
        await processor.close()
        logger.info("Session cleaned up (session=%s)", session_id)


# ---------------------------------------------------------------------------
# Entry point
# ---------------------------------------------------------------------------

if __name__ == "__main__":
    uvicorn.run(
        "main:app",
        host=config.server.host,
        port=config.server.port,
        reload=False,
        log_level="info",
    )
