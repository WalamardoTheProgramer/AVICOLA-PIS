"""
core/fish_tts.py — Cliente de síntesis de voz en tiempo real con Fish Audio.
Utiliza el modelo libre 's2.1-pro-free' y el clon de voz de J.A.R.V.I.S. en español latino.
100% gratuito.
"""

import os
import sys
import re
import json
import asyncio
import logging
from pathlib import Path
from typing import AsyncGenerator

logger = logging.getLogger("JARVIS.FishTTS")

DEFAULT_MODEL_ID = "ae74d1059517440aa6e5d2d50598d179"  # Jarvis Latino (Zlibaldo)
FISH_TTS_URL = "https://api.fish.audio/v1/tts"

def clean_text_for_speech(text: str) -> str:
    """Elimina markdown, emojis técnicos, asteriscos y códigos para locución natural."""
    if not text:
        return ""
    # Quitar bloques de código
    text = re.sub(r'```[\s\S]*?```', '', text)
    text = re.sub(r'`[^`]*`', '', text)
    # Quitar enlaces markdown [texto](url)
    text = re.sub(r'\[([^\]]+)\]\([^\)]+\)', r'\1', text)
    # Quitar asteriscos, numerales y guiones de formato
    text = re.sub(r'[*_~#>`]', '', text)
    # Quitar URLs sueltas
    text = re.sub(r'https?://\S+', '', text)
    # Reemplazar múltiples espacios o saltos de línea por un espacio
    text = re.sub(r'\s+', ' ', text).strip()
    return text

def get_fish_config() -> tuple[str, str]:
    """Obtiene (api_key, model_id) desde api_keys.json."""
    try:
        from memory.config_manager import load_api_keys
        cfg = load_api_keys()
        api_key = cfg.get("fish_audio_api_key", "").strip()
        model_id = cfg.get("fish_audio_model_id", "").strip() or DEFAULT_MODEL_ID
        if api_key:
            return api_key, model_id
    except Exception as e:
        logger.warning(f"Error leyendo configuración de Fish Audio con config_manager: {e}")

    # Fallback paths
    candidates = [
        Path(sys.executable).parent / "config" / "api_keys.json" if getattr(sys, "frozen", False) else None,
        Path(__file__).resolve().parent.parent / "config" / "api_keys.json",
        Path.cwd() / "config" / "api_keys.json",
        Path(os.environ.get("LOCALAPPDATA", "")) / "Programs" / "JARVIS AI" / "config" / "api_keys.json"
    ]
    for p in candidates:
        if p and p.exists():
            try:
                cfg = json.loads(p.read_text(encoding="utf-8"))
                api_key = cfg.get("fish_audio_api_key", "").strip()
                model_id = cfg.get("fish_audio_model_id", "").strip() or DEFAULT_MODEL_ID
                if api_key:
                    return api_key, model_id
            except Exception:
                pass
    return "", DEFAULT_MODEL_ID

_fish_session = None

async def _get_fish_session():
    global _fish_session
    import aiohttp
    if _fish_session is None or _fish_session.closed:
        connector = aiohttp.TCPConnector(
            limit=10,
            keepalive_timeout=75,
            enable_cleanup_closed=True,
            ttl_dns_cache=300
        )
        timeout = aiohttp.ClientTimeout(total=25, connect=5)
        _fish_session = aiohttp.ClientSession(connector=connector, timeout=timeout)
    return _fish_session

async def close_fish_session():
    global _fish_session
    if _fish_session and not _fish_session.closed:
        try:
            await _fish_session.close()
        except Exception:
            pass
        _fish_session = None

async def stream_fish_audio(
    text: str,
    api_key: str = None,
    model_id: str = None,
    stop_event = None
) -> AsyncGenerator[bytes, None]:
    """
    Sintetiza texto y genera un stream de bytes PCM a 44.1kHz 16-bit mono.
    Utiliza conexión persistente y modo de baja latencia para respuesta instantánea.
    """
    clean_text = clean_text_for_speech(text)
    if not clean_text or len(clean_text) < 2:
        return

    if not api_key:
        api_key, default_model = get_fish_config()
        if not model_id:
            model_id = default_model

    if not api_key:
        print("[FishAudio] ⚠️ No hay clave API configurada.")
        return

    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
        "model": "s2.1-pro-free"
    }

    payload = {
        "text": clean_text,
        "reference_id": model_id or DEFAULT_MODEL_ID,
        "format": "pcm",
        "latency": "low"
    }

    try:
        session = await _get_fish_session()
        async with session.post(FISH_TTS_URL, headers=headers, json=payload) as resp:
            if resp.status != 200:
                err_txt = await resp.text()
                print(f"[FishAudio] ❌ Error {resp.status}: {err_txt[:150]}")
                return

            remainder = b""
            async for raw in resp.content.iter_any():
                if stop_event and stop_event.is_set():
                    break
                if not raw:
                    continue
                data = remainder + raw
                if len(data) % 2 != 0:
                    remainder = data[-1:]
                    data = data[:-1]
                else:
                    remainder = b""
                if data:
                    yield data
            if remainder and not (stop_event and stop_event.is_set()):
                # Pad the single odd byte with 0x00 to complete 16-bit word if needed
                yield remainder + b"\x00"
    except asyncio.CancelledError:
        pass
    except Exception as e:
        print(f"[FishAudio] ⚠️ Excepción de conexión: {e}")
