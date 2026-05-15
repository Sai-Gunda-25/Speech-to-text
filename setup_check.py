"""
setup_check.py — Run this before starting the server.

Checks:
  - Python version
  - CUDA availability + version
  - cuDNN version
  - GPU VRAM
  - All required packages
  - Recommends best model for your hardware
"""

import sys
import subprocess


def header(text: str) -> None:
    print(f"\n{'='*60}")
    print(f"  {text}")
    print('='*60)


def ok(msg: str) -> None:
    print(f"  ✅  {msg}")


def warn(msg: str) -> None:
    print(f"  ⚠️   {msg}")


def fail(msg: str) -> None:
    print(f"  ❌  {msg}")


def info(msg: str) -> None:
    print(f"  ℹ️   {msg}")


# ---------------------------------------------------------------------------
# Python version
# ---------------------------------------------------------------------------

header("Python Version")
major, minor = sys.version_info[:2]
version_str = f"Python {major}.{minor}.{sys.version_info.micro}"
if major == 3 and minor >= 10:
    ok(f"{version_str} — compatible")
elif major == 3 and minor == 9:
    warn(f"{version_str} — minimum supported, consider upgrading to 3.11+")
else:
    fail(f"{version_str} — Python 3.9+ required. Please upgrade.")
    sys.exit(1)


# ---------------------------------------------------------------------------
# Required packages
# ---------------------------------------------------------------------------

header("Required Packages")

required = {
    "faster_whisper": "faster-whisper",
    "torch": "torch",
    "numpy": "numpy",
    "fastapi": "fastapi",
    "uvicorn": "uvicorn",
    "websockets": "websockets",
}

missing = []
for module, package in required.items():
    try:
        __import__(module)
        ok(f"{package}")
    except ImportError:
        fail(f"{package} — NOT INSTALLED")
        missing.append(package)

if missing:
    print(f"\n  Run: pip install {' '.join(missing)}")


# ---------------------------------------------------------------------------
# CUDA / GPU detection
# ---------------------------------------------------------------------------

header("GPU & CUDA Detection")

try:
    import torch

    cuda_available = torch.cuda.is_available()

    if cuda_available:
        device_count = torch.cuda.device_count()
        device_name = torch.cuda.get_device_name(0)
        vram_bytes = torch.cuda.get_device_properties(0).total_memory
        vram_gb = vram_bytes / (1024 ** 3)

        ok(f"CUDA available — {device_count} device(s)")
        ok(f"GPU: {device_name}")
        ok(f"VRAM: {vram_gb:.1f} GB")

        cuda_version = torch.version.cuda or "unknown"
        ok(f"CUDA version (PyTorch): {cuda_version}")

        # cuDNN
        cudnn_version = torch.backends.cudnn.version()
        if cudnn_version:
            ok(f"cuDNN version: {cudnn_version}")
        else:
            warn("cuDNN not detected — GPU inference may fail")

        # CTranslate2 CUDA check
        try:
            import ctranslate2
            ct2_cuda = ctranslate2.get_cuda_device_count()
            ok(f"CTranslate2 sees {ct2_cuda} CUDA device(s)")
        except ImportError:
            warn("ctranslate2 not installed (installed with faster-whisper)")
        except Exception as e:
            fail(f"CTranslate2 CUDA error: {e}")

        # Recommend model based on VRAM
        print()
        header("Model Recommendation")
        if vram_gb >= 10:
            ok("Recommended: distil-large-v3  (Systran/faster-distil-whisper-large-v3)")
            info("Compute type: float16")
            info("Expected latency: ~100–150ms")
        elif vram_gb >= 6:
            ok("Recommended: distil-large-v3 with int8_float16")
            info("Compute type: int8_float16")
            info("Expected latency: ~150–200ms")
        elif vram_gb >= 4:
            warn("Recommended: small.en  (limited VRAM)")
            info("Compute type: int8")
            info("Expected latency: ~200–400ms")
        else:
            fail("Less than 4GB VRAM — recommend CPU mode with small.en")
            info("Edit backend/config.py: device='cpu', model_name='small.en'")

    else:
        warn("CUDA not available — running in CPU mode")
        info("Edit backend/config.py:")
        info("  device = 'cpu'")
        info("  compute_type = 'int8'")
        info("  model_name = 'small.en'  (recommended for CPU)")
        info("Expected latency: 500–1500ms")

except ImportError:
    fail("torch not installed — cannot check CUDA")


# ---------------------------------------------------------------------------
# FFmpeg check (needed by faster-whisper internally)
# ---------------------------------------------------------------------------

header("FFmpeg")
try:
    result = subprocess.run(
        ["ffmpeg", "-version"],
        capture_output=True,
        text=True,
    )
    print(result.returncode)
    if result.returncode == 0:
        first_line = result.stdout.split("\n")[0]
        ok(f"FFmpeg found: {first_line[:60]}")
    else:
        fail("FFmpeg not found in PATH")
        info("Download: https://ffmpeg.org/download.html")
        info("Windows: winget install ffmpeg")
except FileNotFoundError:
    fail("FFmpeg not found in PATH")
    info("Download: https://ffmpeg.org/download.html")
    info("Windows: winget install ffmpeg")


# ---------------------------------------------------------------------------
# Summary
# ---------------------------------------------------------------------------

header("Summary")
if missing:
    fail(f"{len(missing)} package(s) missing — install them before running the server")
    print(f"\n  pip install {' '.join(missing)}\n")
else:
    ok("All checks passed — ready to start the server!")
    print()
    print("  Run the backend:")
    print("    cd backend")
    print("    python main.py")
    print()
    print("  Then start the frontend:")
    print("    cd frontend")
    print("    npm run dev")
    print()
