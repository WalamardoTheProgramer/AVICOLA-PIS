"""config_manager.py — Portable API key & environment configuration manager."""
import os
import sys
import json
from pathlib import Path

def get_base_dir() -> Path:
    if getattr(sys, "frozen", False):
        return Path(sys.executable).parent
    return Path(__file__).resolve().parent.parent

BASE_DIR = get_base_dir()
CONFIG_DIR = BASE_DIR / "config"
CONFIG_FILE = CONFIG_DIR / "api_keys.json"

_ENV_MAP = {
    "gemini_api_key": "GEMINI_API_KEY",
    "openrouter_api_key": "OPENROUTER_API_KEY",
    "fish_audio_api_key": "FISH_AUDIO_API_KEY",
    "fish_audio_model_id": "FISH_AUDIO_MODEL_ID",
    "jarvis_voice": "JARVIS_VOICE",
    "ai_provider": "AI_PROVIDER",
    "gemini_model": "GEMINI_MODEL",
    "openrouter_model": "OPENROUTER_MODEL",
    "timezone": "TIMEZONE",
}

def ensure_config_dir() -> None:
    CONFIG_DIR.mkdir(parents=True, exist_ok=True)

def config_exists() -> bool:
    return CONFIG_FILE.exists() or bool(os.environ.get("GEMINI_API_KEY") or os.environ.get("OPENROUTER_API_KEY"))

def is_configured() -> bool:
    keys = load_api_keys()
    return bool(keys.get("gemini_api_key") or keys.get("openrouter_api_key"))

def load_api_keys() -> dict[str, str]:
    data: dict[str, str] = {}
    if CONFIG_FILE.exists():
        try:
            loaded = json.loads(CONFIG_FILE.read_text(encoding="utf-8"))
            if isinstance(loaded, dict):
                data.update(loaded)
        except Exception:
            pass
    for key_name, env_var in _ENV_MAP.items():
        env_val = os.environ.get(env_var, "").strip()
        if env_val and not data.get(key_name):
            data[key_name] = env_val
    return data

def save_api_keys(keys: dict[str, str]) -> None:
    ensure_config_dir()
    CONFIG_FILE.write_text(json.dumps(keys, indent=2, ensure_ascii=False), encoding="utf-8")

def get_gemini_key() -> str:
    return load_api_keys().get("gemini_api_key", "")
