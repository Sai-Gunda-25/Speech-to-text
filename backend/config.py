import os
from dataclasses import dataclass, field
from typing import Literal


# ---------------------------------------------------------------------------
# Model configuration
# ---------------------------------------------------------------------------

@dataclass
class ModelConfig:
    # MODEL OPTIONS:
    # -----------------------------------------------------------------------
    # MULTILINGUAL (Best for most uses):
    #   "deepdml/faster-whisper-large-v3-turbo-ct2"  <-- [BEST] Fast, Accurate, Multilingual
    #   "large-v3"                                   <-- [GPU ONLY] Best accuracy, slow on CPU
    #   "small"                                      <-- [CPU ONLY] Balanced speed/accuracy
    #   "base"                                       <-- [CPU ONLY] Ultra-fast, lower accuracy
    #
    # ENGLISH ONLY (Slightly faster/accurate for English):
    #   "Systran/faster-distil-whisper-large-v3"     <-- [BEST] Fastest for English
    #   "small.en"                                   <-- [CPU ONLY] Good for simple English
    # -----------------------------------------------------------------------
    
    model_name: str = "small.en"
    # DEVICE SWITCHING:
    # Set to "cuda" for GPU, "cpu" for CPU.
    device: Literal["cuda", "cpu"] = "cpu"

    # COMPUTE TYPE:
    # GPU (cuda): "float16" (fastest) or "int8_float16" (less VRAM)
    # CPU:        "int8" (recommended) or "float32"
    compute_type: str = "int8"

    # CPU PERFORMANCE:
    # Set to 4 threads for stability.
    cpu_threads: int = 4

    # Directory to store downloaded models locally
    models_dir: str = os.path.join(os.path.dirname(__file__), "models")

    # Beam size: 1 is fastest for real-time.
    beam_size: int = 1

    # Language hint. None = auto-detect.
    language: str | None = None

    # Hallucination control.
    condition_on_previous_text: bool = False

    log_prob_threshold: float = -1.0
    no_speech_threshold: float = 0.6


# ---------------------------------------------------------------------------
# Audio configuration
# ---------------------------------------------------------------------------

@dataclass
class AudioConfig:
    sample_rate: int = 16000
    channels: int = 1
    bytes_per_sample: int = 2
    chunk_size_samples: int = 512

    # Original buffer for stability
    max_buffer_seconds: float = 8.0
    min_speech_seconds: float = 0.4


# ---------------------------------------------------------------------------
# VAD (Voice Activity Detection) configuration
# ---------------------------------------------------------------------------

@dataclass
class VADConfig:
    speech_threshold: float = 0.4
    silence_threshold: float = 0.35
    
    # Original timing: ~320ms pause
    silence_frames_to_end: int = 10
    pre_speech_buffer_frames: int = 10
    
    # Original segment size: ~4.2s
    max_speech_frames: int = 133


# ---------------------------------------------------------------------------
# Server configuration
# ---------------------------------------------------------------------------

@dataclass
class ServerConfig:
    host: str = "0.0.0.0"
    port: int = 8000
    cors_origins: list[str] = field(default_factory=lambda: [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ])


# ---------------------------------------------------------------------------
# Transcript stabilization configuration
# ---------------------------------------------------------------------------

@dataclass
class TranscriptConfig:
    # Confidence threshold for "stable" words.
    unstable_confidence_threshold: float = 0.8
    partial_preview_words: int = 3


# ---------------------------------------------------------------------------
# Composite app config
# ---------------------------------------------------------------------------

@dataclass
class AppConfig:
    model: ModelConfig = field(default_factory=ModelConfig)
    audio: AudioConfig = field(default_factory=AudioConfig)
    vad: VADConfig = field(default_factory=VADConfig)
    server: ServerConfig = field(default_factory=ServerConfig)
    transcript: TranscriptConfig = field(default_factory=TranscriptConfig)


config = AppConfig()
