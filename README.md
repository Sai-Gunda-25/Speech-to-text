# VoiceScript — Offline Real-Time Speech to Text

> **100% offline · No API keys · GPU-accelerated · Real-time streaming transcription**

Built with `faster-whisper`, `Silero VAD`, `FastAPI WebSocket`, and `Next.js`.

---

## Architecture

```
Browser (Next.js)
   │  AudioWorklet → PCM16 binary frames
   │
   ▼  WebSocket ws://localhost:8000/ws
FastAPI Backend (Python)
   │
   ├─ Silero VAD  → detects speech / silence
   ├─ Audio Buffer → sliding window
   ├─ faster-whisper → GPU transcription
   └─ Transcript Manager → stable + partial split
   │
   ▼  JSON messages
Browser renders real-time transcript
```

---

## Prerequisites

### 1. Python 3.10+
```bash
python --version
```

### 2. FFmpeg
```bash
# Windows
winget install ffmpeg

# Verify
ffmpeg -version
```

### 3. NVIDIA GPU (recommended)
- CUDA 12.x + cuDNN 9
- Driver 530+
- Minimum 6GB VRAM for `distil-large-v3`

### 4. Node.js 18+
```bash
node --version
```

---

## Setup

### Step 1 — Check your environment
```bash
cd offline-stt
python setup_check.py
```

This auto-detects your GPU, VRAM, CUDA version and recommends the best model.

### Step 2 — Backend

```bash
cd backend
python -m venv .venv

# Windows
.venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# For GPU (CUDA 12 + cuDNN 9)
pip install torch --index-url https://download.pytorch.org/whl/cu121
```

> **CPU-only?** Edit `config.py`:
> ```python
> device = "cpu"
> compute_type = "int8"
> model_name = "small.en"
> ```

### Step 3 — Start backend

```bash
# Inside backend/ with .venv active
python main.py
```

First run: downloads the Whisper model (~1.5GB for distil-large-v3). Subsequent starts are instant.

Server starts at: `http://localhost:8000`

### Step 4 — Frontend

```bash
cd frontend
npm install
npm run dev
```

Open: [http://localhost:3000](http://localhost:3000)

### Step 5 — Bulk Claim List API (optional)

The claim list screen at [http://localhost:3000/bulk-claims](http://localhost:3000/bulk-claims) loads rows from ASP.NET Core. Filtering, pagination, sorting, and Excel export run in the browser.

```bash
cd claims-api
dotnet restore
dotnet run
```

API: [http://localhost:5288/api/ClaimManagement/GetBulkClaimDetails/1](http://localhost:5288/api/ClaimManagement/GetBulkClaimDetails/1)

With no Postgres connection string, the API returns seed data for `userId=1`. To use `public.bulk_claim_details`, set `ConnectionStrings:Postgres`.

---

## Usage

1. Start the Python backend (`python main.py`)
2. Start the Next.js frontend (`npm run dev`)
3. Open [http://localhost:3000](http://localhost:3000) in your browser
4. Click the **microphone button**
5. Speak — transcription appears in real time

---

## Model Selection

| Model | VRAM | Speed | Accuracy | Use Case |
|---|---|---|---|---|
| `Systran/faster-distil-whisper-large-v3` | 6GB | Very Fast | Excellent | **Default** — English, GPU |
| `large-v3-turbo` | 8GB | Fast | Best | Multilingual, GPU |
| `small.en` | 1GB | Ultra Fast | Good | CPU / low latency |
| `base.en` | <1GB | Instant | Fair | Ultra-low-latency CPU |

Edit `backend/config.py` → `ModelConfig.model_name` to switch.

---

## WebSocket Protocol

**Client → Server:** Binary frames of PCM16 audio (16kHz, mono, 512 samples/frame)

**Server → Client:** JSON messages:

```json
{ "type": "ready",   "session_id": "abc123", "model": "distil-large-v3" }
{ "type": "partial", "stable": "Hello world", "partial": "this is..." }
{ "type": "final",   "text": "this is a test", "full_transcript": "Hello world this is a test" }
{ "type": "cleared" }
{ "type": "error",   "message": "..." }
```

**Client → Server (control):**
```json
{ "command": "clear" }
{ "command": "get_transcript" }
```

---

## Latency Targets

| Stage | Target |
|---|---|
| Audio chunking (AudioWorklet) | ~32ms |
| VAD (Silero) | <1ms |
| Whisper inference (GPU) | 50–150ms |
| WebSocket + UI render | <20ms |
| **Total end-to-end** | **~100–200ms** |

---

## Troubleshooting

**"CUDA not available" despite having an NVIDIA GPU**
- Install correct CUDA Toolkit: https://developer.nvidia.com/cuda-downloads
- Reinstall PyTorch with CUDA: `pip install torch --index-url https://download.pytorch.org/whl/cu121`

**DLL not found on Windows (cuDNN)**
- Download DLLs from: https://github.com/Purfview/whisper-standalone-win
- Place in `C:\Windows\System32` or add to PATH

**High latency / choppy transcription**
- Reduce `max_buffer_seconds` in `config.py`
- Switch to `small.en` model
- Check GPU utilization: `nvidia-smi`

**No transcript appearing**
- Ensure backend is running: `curl http://localhost:8000/health`
- Check browser console for WebSocket errors
- Check backend terminal for error logs

---

## Project Structure

```
offline-stt/
├── setup_check.py          # Environment check + model recommendation
├── README.md
│
├── backend/
│   ├── main.py             # FastAPI WebSocket server
│   ├── config.py           # All settings (model, VAD, audio, server)
│   ├── transcription_engine.py  # faster-whisper wrapper
│   ├── vad.py              # Silero VAD state machine
│   ├── audio_processor.py  # Per-session audio pipeline
│   ├── transcript_manager.py    # Stable/partial token split
│   └── requirements.txt
│
├── claims-api/                 # ASP.NET Core bulk-claim API
│   ├── Controllers/
│   ├── Models/
│   ├── Services/
│   └── README.md
│
└── frontend/
    ├── src/
    │   ├── app/
    │   │   ├── page.tsx        # Main page
    │   │   ├── bulk-claims/    # Bulk claim list screen
    │   │   ├── layout.tsx      # Root layout + SEO
    │   │   └── globals.css     # Full design system
    │   ├── components/
    │   │   ├── bulk-claims/
    │   │   ├── TranscriptDisplay.tsx
    │   │   ├── AudioVisualizer.tsx
    │   │   ├── MicButton.tsx
    │   │   └── StatusBadge.tsx
    │   └── hooks/
    │       ├── useWebSocket.ts
    │       └── useMicrophone.ts
    └── package.json
```
