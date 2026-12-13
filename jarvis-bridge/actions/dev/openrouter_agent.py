# -*- coding: utf-8 -*-
"""
openrouter_agent.py — Unified Multi-Provider AI (Gemini, OpenRouter, Ollama) reasoning agent for JARVIS.
"""
import json
import urllib.request
import urllib.error
import traceback
from pathlib import Path
from datetime import datetime

BASE_DIR = Path(__file__).resolve().parent.parent
API_FILE = BASE_DIR / "config" / "api_keys.json"

def _load_config() -> dict:
    try:
        from memory.config_manager import load_api_keys
        return load_api_keys()
    except Exception:
        return {}

def _call_gemini(query: str, cfg: dict, time_context: str) -> str:
    """Invoca la API oficial de Google Gemini con el modelo más rápido y actualizado."""
    gemini_key = cfg.get("gemini_api_key", "").strip()
    if not gemini_key:
        return ""
    try:
        from google import genai
        client = genai.Client(api_key=gemini_key)
        
        system_instruction = (
            "Eres JARVIS, el asistente de inteligencia artificial avanzado para escritorio. "
            "Responde de forma clara, directa, elocuente y concisa en español (máximo 2 a 3 oraciones bien estructuradas). "
            + time_context
        )
        
        # Intentar modelos modernos disponibles
        for model_name in ["gemini-3.5-flash-lite", "gemini-3.8-flash", "gemini-flash-latest"]:
            try:
                resp = client.models.generate_content(
                    model=model_name,
                    contents=f"{system_instruction}\n\nPregunta o petición: {query}"
                )
                if resp and resp.text:
                    return resp.text.strip()
            except Exception:
                continue
    except Exception as e:
        print(f"[openrouter_agent] Error invocando Gemini: {e}")
    return ""

def openrouter_agent(query: str, model: str = "google/gemini-3.8-flash") -> str:
    """
    Enruta consultas complejas a Gemini (prioritario), OpenRouter o Ollama Local
    según la configuración del usuario y disponibilidad de servicios.
    """
    cfg = _load_config()
    provider = cfg.get("ai_provider", "gemini").lower().strip()

    # INYECTAR FECHA Y HORA ACTUAL PARA EVITAR ALUCINACIONES
    now = datetime.now()
    time_str = now.strftime("%A, %d %B %Y — %I:%M:%S %p")
    time_context = f" La fecha y hora actual en el sistema es: {time_str}."

    # 1. RUTA DIRECTA DE GEMINI (Óptima en velocidad y disponibilidad)
    if provider == "gemini":
        gemini_result = _call_gemini(query, cfg, time_context)
        if gemini_result:
            return gemini_result

    # 2. LOCAL OLLAMA ROUTING
    if provider == "ollama":
        ollama_url = cfg.get("ollama_url", "http://127.0.0.1:11434").strip().rstrip("/")
        ollama_model = cfg.get("ollama_model", "gemma2:2b").strip()
        
        url = f"{ollama_url}/api/chat"
        payload = {
            "model": ollama_model,
            "messages": [
                {"role": "system", "content": "Eres JARVIS, un asistente inteligente local. Responde de forma clara, directa, muy concisa y al grano en español." + time_context},
                {"role": "user", "content": query}
            ],
            "options": {
                "temperature": 0.3,
                "num_predict": 150
            },
            "stream": False
        }
        
        try:
            req = urllib.request.Request(
                url, 
                data=json.dumps(payload).encode("utf-8"), 
                headers={"Content-Type": "application/json"},
                method="POST"
            )
            with urllib.request.urlopen(req, timeout=15) as response:
                resp_data = json.loads(response.read().decode("utf-8"))
                if "message" in resp_data and "content" in resp_data["message"]:
                    return resp_data["message"]["content"].strip()
        except Exception as e:
            print(f"[openrouter_agent] Ollama no disponible: {e}")
            # Fallback a Gemini si Ollama no está corriendo
            gemini_result = _call_gemini(query, cfg, time_context)
            if gemini_result:
                return gemini_result

    # 3. CLOUD OPENROUTER ROUTING (Con fallback automático a Gemini si falla cuota o modelo)
    api_key = cfg.get("openrouter_api_key", "").strip()
    if api_key and not api_key.startswith("YOUR_"):
        url = "https://openrouter.ai/api/v1/chat/completions"
        headers = {
            "Authorization": f"Bearer {api_key}",
            "HTTP-Referer": "https://github.com/jarvis-beta",
            "X-Title": "JARVIS AI Assistant",
            "Content-Type": "application/json"
        }
        
        active_model = cfg.get("openrouter_model", model).strip()
        # Si el modelo guardado es el antiguo gemini-2.0, actualizar al nuevo
        if "gemini-2.0" in active_model:
            active_model = "google/gemini-3.8-flash"
        
        payload = {
            "model": active_model,
            "max_tokens": 500,
            "messages": [
                {"role": "system", "content": "Eres JARVIS. Responde de forma clara, directa y concisa en español." + time_context},
                {"role": "user", "content": query}
            ]
        }

        try:
            req = urllib.request.Request(
                url, 
                data=json.dumps(payload).encode("utf-8"), 
                headers=headers, 
                method="POST"
            )
            with urllib.request.urlopen(req, timeout=15) as response:
                response_data = json.loads(response.read().decode("utf-8"))
                if "choices" in response_data and len(response_data["choices"]) > 0:
                    return response_data["choices"][0]["message"]["content"].strip()
        except Exception as e:
            print(f"[openrouter_agent] OpenRouter error ({e}), recurriendo a respaldo Gemini...")

    # 4. RESPALDO FINAL A GEMINI
    gemini_result = _call_gemini(query, cfg, time_context)
    if gemini_result:
        return gemini_result

    # 5. RESPALDO DE BÚSQUEDA WEB
    try:
        from actions.web_search import web_search
        return web_search({"query": query})
    except Exception:
        pass

    return "No pude obtener una respuesta en este momento. Por favor verifica la conexión a internet o tus credenciales."
