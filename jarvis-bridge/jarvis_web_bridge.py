"""
jarvis_web_bridge.py — Headless Web API Bridge for JARVIS AI Mod.
Exposes all 65+ JARVIS tools, Gemini multimodal + function calling,
Fish Audio / Edge TTS synthesis, memory, protocols, system telemetry,
document/audio/image processing, and AVICOLA-PIS farm integration over HTTP/CORS.
"""
from __future__ import annotations

import ast
import asyncio
import base64
import importlib
import inspect
import io
import json
import os
import re
import shutil
import sys
import threading
import time
import traceback
import unicodedata
import wave
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from pathlib import Path

from flask import Flask, jsonify, request, send_from_directory
import psutil

BASE_DIR = Path(__file__).resolve().parent
if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))

from beta_config import check_daily_limit, is_pro_tool  # noqa: E402
from core.fish_tts import clean_text_for_speech, stream_fish_audio  # noqa: E402
from core.protocols import add_protocol, delete_protocol, get_protocol, load_protocols  # noqa: E402
from memory.memory_manager import (  # noqa: E402
    forget,
    forget_memory,
    format_memory_for_prompt,
    load_memory,
    update_memory,
)

API_CONFIG_PATH = BASE_DIR / "config" / "api_keys.json"
PROMPT_PATH = BASE_DIR / "core" / "prompt.txt"
RULES_PATH = BASE_DIR / "config" / "rules.json"
GENERATED_DIR = BASE_DIR / "assets" / "generated"
UPLOADS_DIR = BASE_DIR / "config" / "web_uploads"
UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
GENERATED_DIR.mkdir(parents=True, exist_ok=True)

_TOOL_EXECUTOR = ThreadPoolExecutor(max_workers=8, thread_name_prefix="jarvis-web-tool")

try:
    from zoneinfo import ZoneInfo
except ImportError:
    ZoneInfo = None


def load_config() -> dict:
    from memory.config_manager import load_api_keys
    return load_api_keys()


def get_timezone():
    cfg = load_config()
    tz_name = str(cfg.get("timezone", "America/Lima")).strip()
    if ZoneInfo and tz_name:
        try:
            return ZoneInfo(tz_name)
        except Exception:
            pass
    return timezone(timedelta(hours=-5))


# Native JARVIS tools kept in the focused AVICOLA-PIS web bridge
# (Excludes desktop/Windows control, opening Chrome/Google/apps, Spotify/YouTube music, games, etc.)
ALLOWED_NATIVE_TOOLS: frozenset[str] = frozenset({
    "web_search",
    "weather_report",
    "get_current_time",
    "show_hologram",
    "save_memory",
    "knowledge_base",
    "activate_protocol",
    "file_processor",
    "document_creator",
    "image_generation",
    "openrouter_agent",
    "sleep_mode",
    "shutdown_jarvis",
})


CURATED_NATIVE_TOOL_DECLARATIONS: list[dict] = [{'name': 'activate_protocol', 'description': "Activa un Workspace o Protocolo de Entorno configurado por el usuario. Usa esta herramienta cuando el usuario te pida activar un protocolo (ej. 'Protocolo Trabajo', 'Modo Ocio').", 'parameters': {'type': 'OBJECT', 'properties': {'protocol_name': {'type': 'STRING', 'description': 'El nombre del protocolo a activar.'}}}}, {'name': 'show_hologram', 'description': 'Muestra información visual, noticias, artículos web o imágenes en un widget holográfico flotante dorado.', 'parameters': {'type': 'OBJECT', 'properties': {'url': {'type': 'STRING', 'description': 'URL a mostrar (opcional, ej. para noticias o web)'}, 'html': {'type': 'STRING', 'description': 'Contenido HTML a renderizar (opcional)'}}}}, {'name': 'get_current_time', 'description': 'Obtiene la fecha y hora actual exacta del sistema con precisión de segundos para programar alarmas, cronómetros o confirmar la hora exacta en tiempo real si el usuario lo solicita explícitamente.', 'parameters': {'type': 'OBJECT', 'properties': {}}}, {'name': 'web_search', 'description': 'Searches the web for any information.', 'parameters': {'type': 'OBJECT', 'properties': {'query': {'type': 'STRING', 'description': 'Search query'}, 'mode': {'type': 'STRING', 'description': 'search (default) or compare'}, 'items': {'type': 'ARRAY', 'items': {'type': 'STRING'}, 'description': 'Items to compare'}, 'aspect': {'type': 'STRING', 'description': 'price | specs | reviews'}}, 'required': ['query']}}, {'name': 'weather_report', 'description': 'Gives the weather report to user', 'parameters': {'type': 'OBJECT', 'properties': {'city': {'type': 'STRING', 'description': 'City name'}}, 'required': ['city']}}, {'name': 'sleep_mode', 'description': "Entra en modo suspensión / silencio. Desactiva el micrófono para la IA hasta que el usuario diga 'JARVIS', 'activa otra vez', 'despierta' o 'oye JARVIS'. Usar SIEMPRE que el usuario diga 'modo suspensión', 'modo suspension', 'suspéndete', 'duérmete', 'a dormir', 'silencio' o similares.", 'parameters': {'type': 'OBJECT', 'properties': {}}}, {'name': 'shutdown_jarvis', 'description': 'Shuts down the assistant completely. Call this when the user expresses intent to end the conversation, close the assistant, say goodbye, or stop Jarvis. The user can say this in ANY language.', 'parameters': {'type': 'OBJECT', 'properties': {}}}, {'name': 'file_processor', 'description': "Processes any file that the user has uploaded or dropped onto the interface. Use this when the user refers to an uploaded file and wants an action on it. Supports: images (describe/ocr/resize/compress/convert), PDFs (summarize/extract_text/to_word), Word docs & text files (summarize/fix/reformat/translate), CSV/Excel (analyze/stats/filter/sort/convert), JSON/XML (validate/format/analyze), code files (explain/review/fix/optimize/run/document/test), audio (transcribe/trim/convert/info), video (trim/extract_audio/extract_frame/compress/transcribe/info), archives (list/extract), presentations (summarize/extract_text). ALWAYS call this tool when a file has been uploaded and the user gives a command about it. If the user's command is ambiguous, pick the most logical action for that file type.", 'parameters': {'type': 'OBJECT', 'properties': {'file_path': {'type': 'STRING', 'description': 'Full path to the uploaded file. Leave empty to use the currently uploaded file.'}, 'action': {'type': 'STRING', 'description': 'What to do with the file. Examples by type:\nimage: describe | ocr | resize | compress | convert | info\npdf: summarize | extract_text | to_word | info\ndocx/txt: summarize | fix | reformat | translate_hint | word_count | to_bullet\ncsv/excel: analyze | stats | filter | sort | convert | info\njson: validate | format | analyze | to_csv\ncode: explain | review | fix | optimize | run | document | test\naudio: transcribe | trim | convert | info\nvideo: trim | extract_audio | extract_frame | compress | transcribe | info | convert\narchive: list | extract\npptx: summarize | extract_text | analyze'}, 'instruction': {'type': 'STRING', 'description': "Free-form instruction if action doesn't cover it. E.g. 'translate this to Turkish', 'find all email addresses'"}, 'format': {'type': 'STRING', 'description': "Target format for conversion. E.g. 'mp3', 'pdf', 'csv', 'png'"}, 'width': {'type': 'INTEGER', 'description': 'Target width for image resize'}, 'height': {'type': 'INTEGER', 'description': 'Target height for image resize'}, 'scale': {'type': 'NUMBER', 'description': 'Scale factor for image resize (e.g. 0.5)'}, 'quality': {'type': 'INTEGER', 'description': 'Quality 1-100 for image/video compress'}, 'start': {'type': 'STRING', 'description': 'Start time for trim: seconds or HH:MM:SS'}, 'end': {'type': 'STRING', 'description': 'End time for trim: seconds or HH:MM:SS'}, 'timestamp': {'type': 'STRING', 'description': 'Timestamp for video frame extraction HH:MM:SS'}, 'column': {'type': 'STRING', 'description': 'Column name for CSV filter/sort'}, 'value': {'type': 'STRING', 'description': 'Filter value for CSV filter'}, 'condition': {'type': 'STRING', 'description': 'Filter condition: equals|contains|gt|lt'}, 'ascending': {'type': 'BOOLEAN', 'description': 'Sort order for CSV sort (default: true)'}, 'save': {'type': 'BOOLEAN', 'description': 'Save result to file (default: true)'}, 'destination': {'type': 'STRING', 'description': 'Output folder for archive extract'}}, 'required': []}}, {'name': 'knowledge_base', 'description': "Segundo cerebro / base de conocimiento personal. Guardar notas, ideas, snippets de código, referencias, hechos, preguntas. Buscar en el conocimiento guardado, exportar. Usar para: 'recordá que...', 'guardá esta idea', 'anotá este código', 'buscar en mis notas'.", 'parameters': {'type': 'OBJECT', 'properties': {'action': {'type': 'STRING', 'description': 'add/save/store | search/find | list | get/read/view | update | delete | stats | export'}, 'title': {'type': 'STRING', 'description': 'Título de la entrada'}, 'content': {'type': 'STRING', 'description': 'Contenido o texto a guardar'}, 'type': {'type': 'STRING', 'description': 'note | idea | snippet | reference | fact | task | question'}, 'tags': {'type': 'STRING', 'description': 'Tags separados por coma (ej: python, jarvis, idea)'}, 'query': {'type': 'STRING', 'description': 'Búsqueda en la base de conocimiento'}, 'entry_id': {'type': 'STRING', 'description': 'ID de la entrada para get/update/delete'}, 'path': {'type': 'STRING', 'description': 'Ruta para exportar (action=export)'}}, 'required': ['action']}}, {'name': 'save_memory', 'description': 'Save an important personal fact about the user to long-term memory. Call this silently whenever the user reveals something worth remembering: name, age, city, job, preferences, hobbies, relationships, projects, or future plans. Do NOT call for: weather, reminders, searches, or one-time commands. Do NOT announce that you are saving — just call it silently. Values must be in English regardless of the conversation language.', 'parameters': {'type': 'OBJECT', 'properties': {'category': {'type': 'STRING', 'description': 'identity — name, age, birthday, city, job, language, nationality | preferences — favorite food/color/music/film/game/sport, hobbies | projects — active projects, goals, things being built | relationships — friends, family, partner, colleagues | wishes — future plans, things to buy, travel dreams | notes — habits, schedule, anything else worth remembering'}, 'key': {'type': 'STRING', 'description': 'Short snake_case key (e.g. name, favorite_food, sister_name)'}, 'value': {'type': 'STRING', 'description': 'Concise value in English (e.g. Fatih, pizza, older sister)'}}, 'required': ['category', 'key', 'value']}}, {'name': 'image_generation', 'description': "Genera imágenes con inteligencia artificial a partir de una descripción en texto. Usa Pollinations.ai (gratis, open-source, sin API key) o Gemini. SIEMPRE llamar cuando el usuario pide 'generame una imagen', 'crea una foto de', 'dibujame', 'haceme una imagen', 'quiero una foto de', o 'mostrame', etc. Después de generar, la imagen se muestra automáticamente en el widget de JARVIS.", 'parameters': {'type': 'OBJECT', 'properties': {'prompt': {'type': 'STRING', 'description': 'Descripción detallada de la imagen a generar'}, 'count': {'type': 'INTEGER', 'description': 'Cantidad de imágenes (1-4, default: 1)'}, 'aspect_ratio': {'type': 'STRING', 'description': 'Relación de aspecto: 1:1 | 4:3 | 3:4 | 16:9 | 9:16 (default: 1:1)'}, 'save_path': {'type': 'STRING', 'description': 'Carpeta de guardado (default: ~/Pictures/JARVIS_Generadas)'}}, 'required': ['prompt']}}, {'name': 'document_creator', 'description': 'Creates Word documents (.docx) or Excel spreadsheets (.xlsx) locally, OR Google Docs / Google Sheets in the cloud. Use when the user asks to create a document, report, letter, table, spreadsheet, budget, list, or any file with structured content. For documents: provide title and content (use ## for headings, - for bullet lists). For spreadsheets: provide title and sheets with headers and rows. Always call this tool — never just say you created it.', 'parameters': {'type': 'OBJECT', 'properties': {'action': {'type': 'STRING', 'description': 'word — create a local .docx Word file | excel — create a local .xlsx Excel file | google_doc — create a Google Doc in the cloud | google_sheet — create a Google Sheet in the cloud'}, 'title': {'type': 'STRING', 'description': 'Title or filename of the document/spreadsheet'}, 'content': {'type': 'STRING', 'description': 'For word / google_doc: full text content. Use ## Section for main headings, # SubSection for sub-headings, - item for bullet points, blank line between paragraphs.'}, 'sheets': {'type': 'ARRAY', 'description': 'For excel / google_sheet: list of sheet objects. Each object has: name (string), headers (array of strings), rows (array of arrays with cell values).', 'items': {'type': 'OBJECT', 'properties': {'name': {'type': 'STRING', 'description': 'Sheet tab name'}, 'headers': {'type': 'ARRAY', 'items': {'type': 'STRING'}, 'description': 'Column headers'}, 'rows': {'type': 'ARRAY', 'items': {'type': 'ARRAY', 'items': {'type': 'STRING'}}, 'description': 'Data rows'}}}}, 'save_path': {'type': 'STRING', 'description': 'Optional: full file path to save locally (e.g. C:/Users/User/Desktop/report.docx). Defaults to ~/Documents/'}}, 'required': ['action', 'title']}}, {'name': 'openrouter_agent', 'description': "Delega una tarea intelectualmente compleja, de análisis o redacción larga a OpenRouter (un motor de texto alternativo). Usar cuando el usuario pida: 'usa openrouter para esto', 'consulta a claude', 'usa otro modelo', 'analiza este código largo', 'redacta un ensayo', o cuando percibas que la tarea es puramente de texto avanzado.", 'parameters': {'type': 'OBJECT', 'properties': {'query': {'type': 'STRING', 'description': 'El prompt o instrucción completa para el agente de OpenRouter'}, 'model': {'type': 'STRING', 'description': 'Opcional. Modelo a usar, por defecto google/gemini-2.5-flash'}}, 'required': ['query']}}]

def load_native_tool_declarations() -> list[dict]:
    """Return curated standalone web-safe JARVIS tool declarations (no desktop PyQt6 dependency)."""
    return [d for d in CURATED_NATIVE_TOOL_DECLARATIONS if d.get("name") in ALLOWED_NATIVE_TOOLS]


AVICOLA_TOOL_DECLARATIONS: list[dict] = [
    {
        "name": "avicola_navigate",
        "description": (
            "Navega automáticamente en la aplicación web Gestión Avícola a una sección específica "
            "(/dashboard, /lotes, /registro-diario, /pesajes, /eventos-sanitarios, /indicadores, "
            "/desviaciones, /planes-accion, /usuarios, /asistente)."
        ),
        "parameters": {
            "type": "OBJECT",
            "properties": {
                "route": {
                    "type": "STRING",
                    "description": "Ruta destino, ej: /dashboard, /lotes, /registro-diario, /pesajes, /eventos-sanitarios, /indicadores, /desviaciones, /planes-accion, /usuarios, /asistente",
                }
            },
            "required": ["route"],
        },
    },
    {
        "name": "avicola_get_farm_summary",
        "description": (
            "Devuelve un resumen completo y actualizado de la finca avícola actual: galpones, líneas genéticas, "
            "lotes activos y cerrados, últimos indicadores, desviaciones detectadas, planes de acción y usuarios."
        ),
        "parameters": {"type": "OBJECT", "properties": {}},
    },
    {
        "name": "avicola_create_lot",
        "description": "Crea un nuevo lote de aves en la finca actual (requiere rol ADMINISTRADOR).",
        "parameters": {
            "type": "OBJECT",
            "properties": {
                "galpon_id": {"type": "INTEGER", "description": "ID del galpón activo"},
                "linea_id": {"type": "INTEGER", "description": "ID de la línea genética"},
                "fecha_ingreso": {"type": "STRING", "description": "Fecha YYYY-MM-DD"},
                "edad_ingreso_dias": {"type": "INTEGER", "description": "Edad de ingreso en días (mínimo 1)"},
                "poblacion_inicial": {"type": "INTEGER", "description": "Cantidad inicial de aves"},
            },
            "required": ["galpon_id", "linea_id", "fecha_ingreso", "poblacion_inicial"],
        },
    },
    {
        "name": "avicola_close_lot",
        "description": "Cierra un lote activo existente en la finca (requiere rol ADMINISTRADOR).",
        "parameters": {
            "type": "OBJECT",
            "properties": {
                "lote_id": {"type": "INTEGER", "description": "ID del lote a cerrar"}
            },
            "required": ["lote_id"],
        },
    },
    {
        "name": "avicola_create_daily_record",
        "description": (
            "Registra la actividad diaria de un lote activo (mortalidad, descartes, alimento servido kg, "
            "agua consumida lt, huevos, estado de cama, cortinas, signos observados, nota del galponero)."
        ),
        "parameters": {
            "type": "OBJECT",
            "properties": {
                "lote_id": {"type": "INTEGER", "description": "ID del lote activo"},
                "fecha": {"type": "STRING", "description": "Fecha YYYY-MM-DD"},
                "edad_lote_dias": {"type": "INTEGER", "description": "Edad actual del lote en días"},
                "alimento_servido_kg": {"type": "NUMBER", "description": "Alimento servido en kg"},
                "mortalidad_dia": {"type": "INTEGER", "description": "Aves muertas del día (default 0)"},
                "descarte_dia": {"type": "INTEGER", "description": "Aves descartadas (default 0)"},
                "causa_baja_principal": {"type": "STRING", "description": "Causa principal de baja (opcional)"},
                "agua_consumida_lt": {"type": "NUMBER", "description": "Agua consumida en litros (opcional)"},
                "huevos_totales": {"type": "INTEGER", "description": "Huevos totales (default 0)"},
                "huevos_rotos_sucios": {"type": "INTEGER", "description": "Huevos rotos o sucios (default 0)"},
                "estado_cama": {"type": "STRING", "description": "SECA, HUMEDA o APELMAZADA"},
                "manejo_cortinas": {"type": "STRING", "description": "ABIERTAS, SEMIABIERTAS o CERRADAS"},
                "signos_observados": {"type": "STRING", "description": "Signos clínicos/operativos observados"},
                "nota_galponero": {"type": "STRING", "description": "Observación del galponero"},
            },
            "required": ["lote_id", "fecha", "edad_lote_dias", "alimento_servido_kg"],
        },
    },
    {
        "name": "avicola_create_weighing",
        "description": "Registra un pesaje semanal para un lote activo.",
        "parameters": {
            "type": "OBJECT",
            "properties": {
                "lote_id": {"type": "INTEGER", "description": "ID del lote"},
                "fecha": {"type": "STRING", "description": "Fecha YYYY-MM-DD"},
                "edad_lote_dias": {"type": "INTEGER", "description": "Edad del lote en días"},
                "aves_muestreadas": {"type": "INTEGER", "description": "Cantidad de aves pesadas"},
                "peso_promedio_g": {"type": "NUMBER", "description": "Peso promedio en gramos"},
                "uniformidad_pct": {"type": "NUMBER", "description": "Porcentaje de uniformidad (opcional)"},
            },
            "required": ["lote_id", "fecha", "edad_lote_dias", "aves_muestreadas", "peso_promedio_g"],
        },
    },
    {
        "name": "avicola_create_sanitary_event",
        "description": "Registra un evento sanitario u operativo (VACUNA, TRATAMIENTO, VITAMINAS, FALLA_OPERATIVA).",
        "parameters": {
            "type": "OBJECT",
            "properties": {
                "lote_id": {"type": "INTEGER", "description": "ID del lote"},
                "fecha": {"type": "STRING", "description": "Fecha YYYY-MM-DD"},
                "tipo_evento": {"type": "STRING", "description": "VACUNA, TRATAMIENTO, VITAMINAS o FALLA_OPERATIVA"},
                "descripcion": {"type": "STRING", "description": "Descripción breve del evento"},
                "observacion": {"type": "STRING", "description": "Detalle adicional (opcional)"},
            },
            "required": ["lote_id", "fecha", "tipo_evento", "descripcion"],
        },
    },
    {
        "name": "avicola_create_action_plan",
        "description": "Crea un nuevo plan de acción correctivo o preventivo vinculado a un lote (requiere rol ADMINISTRADOR).",
        "parameters": {
            "type": "OBJECT",
            "properties": {
                "lote_id": {"type": "INTEGER", "description": "ID del lote"},
                "titulo": {"type": "STRING", "description": "Título del plan de acción"},
                "descripcion": {"type": "STRING", "description": "Acciones concretas a realizar"},
                "responsable_usuario_id": {"type": "INTEGER", "description": "ID del usuario responsable activo"},
                "prioridad": {"type": "STRING", "description": "BAJA, MEDIA, ALTA o CRITICA"},
                "fecha_limite": {"type": "STRING", "description": "Fecha límite YYYY-MM-DD"},
            },
            "required": ["lote_id", "titulo", "descripcion", "responsable_usuario_id", "prioridad", "fecha_limite"],
        },
    },
    {
        "name": "avicola_update_action_plan",
        "description": "Actualiza el estado de un plan de acción existente (PENDIENTE, EN_PROGRESO, COMPLETADO, CANCELADO).",
        "parameters": {
            "type": "OBJECT",
            "properties": {
                "plan_id": {"type": "INTEGER", "description": "ID del plan de acción"},
                "estado": {"type": "STRING", "description": "PENDIENTE, EN_PROGRESO, COMPLETADO o CANCELADO"},
            },
            "required": ["plan_id", "estado"],
        },
    },
    {
        "name": "avicola_save_recommendation",
        "description": (
            "Guarda un diagnóstico y recomendación de IA en la base de datos de la finca "
            "(tabla recomendaciones_ia) para un lote."
        ),
        "parameters": {
            "type": "OBJECT",
            "properties": {
                "lote_id": {"type": "INTEGER", "description": "ID del lote analizado"},
                "nivel_alerta": {"type": "STRING", "description": "NORMAL, PREVENTIVA o CRITICA"},
                "diagnostico_ia": {"type": "STRING", "description": "Diagnóstico técnico del lote"},
                "acciones_sugeridas": {"type": "STRING", "description": "Lista clara de acciones sugeridas"},
            },
            "required": ["lote_id", "nivel_alerta", "diagnostico_ia", "acciones_sugeridas"],
        },
    },
    {
        "name": "avicola_create_worker",
        "description": "Crea una cuenta de trabajador en la finca (requiere rol ADMINISTRADOR, contraseña mín. 12 caracteres).",
        "parameters": {
            "type": "OBJECT",
            "properties": {
                "nombre": {"type": "STRING", "description": "Nombre completo"},
                "email": {"type": "STRING", "description": "Correo electrónico"},
                "password": {"type": "STRING", "description": "Contraseña (mínimo 12 caracteres)"},
            },
            "required": ["nombre", "email", "password"],
        },
    },
    {
        "name": "avicola_toggle_worker",
        "description": "Activa o desactiva la cuenta de un trabajador (requiere rol ADMINISTRADOR).",
        "parameters": {
            "type": "OBJECT",
            "properties": {
                "usuario_id": {"type": "INTEGER", "description": "ID del usuario"},
                "activo": {"type": "BOOLEAN", "description": "true para activar, false para desactivar"},
            },
            "required": ["usuario_id", "activo"],
        },
    },
    {
        "name": "jarvis_set_theme",
        "description": "Cambia el tema visual del pollo JARVIS en la página web (gold, cyan, red, green, purple, white, olive).",
        "parameters": {
            "type": "OBJECT",
            "properties": {
                "theme": {
                    "type": "STRING",
                    "description": "Tema: gold, cyan, red, green, purple, white, olive",
                }
            },
            "required": ["theme"],
        },
    },
    {
        "name": "jarvis_set_voice",
        "description": (
            "Cambia la voz de síntesis de JARVIS entre las 9 voces disponibles "
            "(fish_audio, Charon, Fenrir, Orus, Puck, Aoede, Kore, Leda, Zephyr) "
            "y opcionalmente el modelo latino de Fish Audio."
        ),
        "parameters": {
            "type": "OBJECT",
            "properties": {
                "voice": {
                    "type": "STRING",
                    "description": "Voz: fish_audio, Charon, Fenrir, Orus, Puck, Aoede, Kore, Leda o Zephyr",
                },
                "fish_model_id": {
                    "type": "STRING",
                    "description": "ID opcional del modelo Fish Audio (ej: ae74d1059517440aa6e5d2d50598d179, a728b3e3bda3425799f0555792b463ff, 543e8fb49194469e97efc20e962c8670)",
                },
            },
            "required": ["voice"],
        },
    },
]

JARVIS_VOICES = [
    {"id": "fish_audio", "gender": "Clonada", "provider": "Fish Audio", "label": "Fish Audio (Tu Voz Clonada / J.A.R.V.I.S. Latino)", "description": "Clon de voz personalizado en Fish Audio"},
    {"id": "Charon", "gender": "Masculina", "provider": "Gemini", "label": "Charon — Masculina", "description": "Profunda, calmada y formal"},
    {"id": "Fenrir", "gender": "Masculina", "provider": "Gemini", "label": "Fenrir — Masculina", "description": "Grave, madura y autoritaria"},
    {"id": "Orus", "gender": "Masculina", "provider": "Gemini", "label": "Orus — Masculina", "description": "Clásica y equilibrada"},
    {"id": "Puck", "gender": "Masculina", "provider": "Gemini", "label": "Puck — Masculina", "description": "Ágil y conversacional"},
    {"id": "Aoede", "gender": "Femenina", "provider": "Gemini", "label": "Aoede — Femenina", "description": "Cálida y sofisticada"},
    {"id": "Kore", "gender": "Femenina", "provider": "Gemini", "label": "Kore — Femenina", "description": "Suave y precisa"},
    {"id": "Leda", "gender": "Femenina", "provider": "Gemini", "label": "Leda — Femenina", "description": "Clara, natural y fluida"},
    {"id": "Zephyr", "gender": "Femenina", "provider": "Gemini", "label": "Zephyr — Femenina", "description": "Dinámica y expresiva"},
]

CUSTOM_FISH_VOICES_PATH = BASE_DIR / "config" / "custom_fish_voices.json"

FISH_VOICE_MODELS = [
    {"id": "1177f1b1eef64faaac6189c86b33f265", "label": "Dr. Doom (Voz Clonada)"},
    {"id": "25f7a79693254c1a81173e7d6071af1a", "label": "Asistente Pollo Avícola (Tu Voz Clonada)"},
    {"id": "50c59087efe8430b8b68f5ea0392359d", "label": "Simon / Goku Latino (Voz Clonada)"},
    {"id": "408fef98d3054a3995bd07ba35e481ac", "label": "Simon / Goku v2 (Voz Clonada)"},
    {"id": "ae74d1059517440aa6e5d2d50598d179", "label": "Jarvis Latino Oficial (Zlibaldo - Top #1)"},
    {"id": "a728b3e3bda3425799f0555792b463ff", "label": "Jarvis Latino Formal (César Tapia - Calma militar)"},
    {"id": "543e8fb49194469e97efc20e962c8670", "label": "Jarvis Latino Alternativo (Parrales)"},
]


def load_all_fish_models() -> list[dict]:
    models = list(FISH_VOICE_MODELS)
    seen = {m["id"] for m in models}
    if CUSTOM_FISH_VOICES_PATH.exists():
        try:
            extra = json.loads(CUSTOM_FISH_VOICES_PATH.read_text(encoding="utf-8"))
            for item in extra:
                if isinstance(item, dict) and item.get("id") and item["id"] not in seen:
                    models.insert(0, {"id": item["id"], "label": item.get("label", item["id"])})
                    seen.add(item["id"])
        except Exception:
            pass
    return models

GEMINI_VOICE_NAMES = {"Charon", "Fenrir", "Orus", "Puck", "Aoede", "Kore", "Leda", "Zephyr"}
FEMALE_VOICES = {"Aoede", "Kore", "Leda", "Zephyr"}


def save_voice_config(voice: str | None = None, fish_model_id: str | None = None) -> dict:
    cfg = load_config()
    if voice:
        matched = next((v["id"] for v in JARVIS_VOICES if v["id"].lower() == voice.lower().strip()), None)
        if matched:
            cfg["jarvis_voice"] = matched
    if fish_model_id is not None and str(fish_model_id).strip():
        cfg["fish_audio_model_id"] = str(fish_model_id).strip()
    try:
        API_CONFIG_PATH.parent.mkdir(parents=True, exist_ok=True)
        API_CONFIG_PATH.write_text(json.dumps(cfg, indent=2, ensure_ascii=False), encoding="utf-8")
    except Exception as exc:
        print(f"[WebBridge] Error saving voice config: {exc}")
    return cfg

NATIVE_TOOL_DECLARATIONS = load_native_tool_declarations()
NORMAL_TOOL_DECLARATIONS = NATIVE_TOOL_DECLARATIONS + [
    d for d in AVICOLA_TOOL_DECLARATIONS if d["name"] in ("jarvis_set_theme", "jarvis_set_voice")
]
ALL_TOOL_DECLARATIONS = NATIVE_TOOL_DECLARATIONS + AVICOLA_TOOL_DECLARATIONS
ALLOWED_WEB_TOOL_NAMES: frozenset[str] = frozenset(d["name"] for d in ALL_TOOL_DECLARATIONS)

# Explicit tool function mapping for fast direct dispatch
_DIRECT_IMPORT_MAP = {
    "file_processor": ("actions.file_processor", "file_processor"),
    "weather_report": ("actions.weather_report", "weather_action"),
    "web_search": ("actions.web_search", "web_search"),
    "knowledge_base": ("actions.knowledge_base", "knowledge_base"),
    "document_creator": ("actions.document_creator", "document_creator"),
    "image_generation": ("actions.image_generation", "image_generation"),
    "openrouter_agent": ("actions.openrouter_agent", "openrouter_agent"),
}


class _HoloSignalShim:
    def __init__(self, collector: list):
        self._collector = collector

    def emit(self, url: str = "", html: str = ""):
        self._collector.append({"type": "hologram", "url": url, "html": html})


class _WinShim:
    def __init__(self, collector: list):
        self._holo_sig = _HoloSignalShim(collector)


class WebPlayerShim:
    """Headless JarvisUI shim so every native action works seamlessly from the web."""

    def __init__(self):
        self.logs: list[str] = []
        self.state: str = "THINKING"
        self.muted: bool = False
        self.current_file: str | None = None
        self.ui_effects: list[dict] = []
        self._win = _WinShim(self.ui_effects)

    def write_log(self, text: str):
        if text:
            self.logs.append(str(text))

    def set_state(self, state: str):
        self.state = state

    def set_subtitle(self, text: str):
        pass

    def speak(self, text: str):
        if text:
            self.logs.append(f"SPEAK: {text}")


def _resolve_callable(tool_name: str):
    if tool_name in _DIRECT_IMPORT_MAP:
        mod_name, fn_name = _DIRECT_IMPORT_MAP[tool_name]
        mod = importlib.import_module(mod_name)
        return getattr(mod, fn_name)
    mod = importlib.import_module(f"actions.{tool_name}")
    if hasattr(mod, tool_name):
        return getattr(mod, tool_name)
    raise ImportError(f"Callable for '{tool_name}' not found")


def _extract_document_text(path: Path) -> str:
    ext = path.suffix.lower()
    if ext in {".txt", ".md", ".csv", ".json", ".py", ".js", ".jsx", ".ts", ".php", ".sql", ".html", ".css", ".log"}:
        return path.read_text(encoding="utf-8", errors="replace")
    if ext == ".docx":
        import xml.etree.ElementTree as ET
        import zipfile

        with zipfile.ZipFile(path) as archive:
            xml_data = archive.read("word/document.xml")
        root = ET.fromstring(xml_data)
        return "\n".join(text.text for text in root.iter() if text.text)
    if ext == ".xlsx":
        import xml.etree.ElementTree as ET
        import zipfile

        with zipfile.ZipFile(path) as archive:
            names = set(archive.namelist())
            shared = []
            if "xl/sharedStrings.xml" in names:
                root = ET.fromstring(archive.read("xl/sharedStrings.xml"))
                shared = ["".join(t.text or "" for t in item.iter() if t.tag.endswith("}t")) for item in root]
            values = []
            for name in sorted(n for n in names if n.startswith("xl/worksheets/sheet") and n.endswith(".xml")):
                root = ET.fromstring(archive.read(name))
                for cell in root.iter():
                    if not cell.tag.endswith("}c"):
                        continue
                    value = next((child.text for child in cell if child.tag.endswith("}v")), None)
                    if value is not None:
                        values.append(shared[int(value)] if cell.attrib.get("t") == "s" else value)
        return "\n".join(values)
    if ext == ".pdf":
        from pypdf import PdfReader

        return "\n".join(page.extract_text() or "" for page in PdfReader(str(path)).pages)
    raise RuntimeError(f"Formato no compatible: {ext or 'sin extensión'}")


def _pcm_to_wav_bytes(pcm_bytes: bytes, sample_rate: int = 44100, channels: int = 1, sampwidth: int = 2) -> bytes:
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        wf.setnchannels(channels)
        wf.setsampwidth(sampwidth)
        wf.setframerate(sample_rate)
        wf.writeframes(pcm_bytes)
    return buf.getvalue()


_FISH_HTTP_SESSION = None
_FISH_SESSION_LOCK = threading.Lock()
_CACHED_GEMINI_TOOLS = None
_CACHED_GENAI_CLIENTS: dict[str, object] = {}


def _get_fish_http_session():
    global _FISH_HTTP_SESSION
    with _FISH_SESSION_LOCK:
        if _FISH_HTTP_SESSION is None:
            import requests
            from requests.adapters import HTTPAdapter

            sess = requests.Session()
            adapter = HTTPAdapter(pool_connections=10, pool_maxsize=10)
            sess.mount("https://", adapter)
            sess.mount("http://", adapter)
            _FISH_HTTP_SESSION = sess
        return _FISH_HTTP_SESSION


def _get_cached_genai_client(api_key: str):
    from google import genai

    client = _CACHED_GENAI_CLIENTS.get(api_key)
    if client is None:
        client = genai.Client(api_key=api_key)
        _CACHED_GENAI_CLIENTS[api_key] = client
    return client


async def _synthesize_tts_async(
    text: str,
    voice: str | None = None,
    fish_model_id: str | None = None,
) -> tuple[bytes | None, str]:
    """Synthesize JARVIS voice using selected voice: Fish Audio clone (MP3 keep-alive), 8 Gemini voices, Live API, Edge TTS, or gTTS."""
    clean = clean_text_for_speech(text)
    if not clean or len(clean) < 2:
        return None, ""
    tts_text = clean[:1800]

    cfg = load_config()
    selected_voice = (voice or cfg.get("jarvis_voice") or "fish_audio").strip()
    selected_fish_model = (
        fish_model_id or cfg.get("fish_audio_model_id") or "25f7a79693254c1a81173e7d6071af1a"
    ).strip()

    # Normalize casing for Gemini voice names
    matched_gemini = next((v for v in GEMINI_VOICE_NAMES if v.lower() == selected_voice.lower()), None)
    if matched_gemini:
        selected_voice = matched_gemini
    elif selected_voice.lower() == "fish_audio":
        selected_voice = "fish_audio"

    loop = asyncio.get_event_loop()

    # 1. Fish Audio JARVIS / Cloned Voice (keep-alive Session with automatic retry on stale socket / 502)
    if selected_voice == "fish_audio":
        fish_key = str(cfg.get("fish_audio_api_key", "")).strip()
        if fish_key:
            def _call_fish_sync():
                global _FISH_HTTP_SESSION
                headers = {
                    "Authorization": f"Bearer {fish_key}",
                    "Content-Type": "application/json",
                    "model": "s2.1-pro-free",
                }
                payload = {
                    "text": tts_text,
                    "reference_id": selected_fish_model,
                    "format": "mp3",
                    "latency": "low",
                }
                last_err = None
                for attempt in range(2):
                    try:
                        sess = _get_fish_http_session()
                        resp = sess.post(
                            "https://api.fish.audio/v1/tts",
                            headers=headers,
                            json=payload,
                            timeout=20,
                        )
                        if resp.status_code == 200 and len(resp.content) > 256:
                            return resp.content
                        last_err = RuntimeError(f"HTTP {resp.status_code}: {resp.text[:200]}")
                        if resp.status_code < 500:
                            break
                    except Exception as exc:
                        last_err = exc
                        # Reset pooled session on closed/aborted socket before retrying
                        with _FISH_SESSION_LOCK:
                            if _FISH_HTTP_SESSION is not None:
                                try:
                                    _FISH_HTTP_SESSION.close()
                                except Exception:
                                    pass
                                _FISH_HTTP_SESSION = None
                raise last_err or RuntimeError("Fish Audio sin respuesta")

            try:
                mp3_bytes = await loop.run_in_executor(_TOOL_EXECUTOR, _call_fish_sync)
                if len(mp3_bytes) > 256:
                    return mp3_bytes, "audio/mpeg"
            except Exception as exc:
                print(f"[WebBridge TTS] Fish Audio fallback ({selected_fish_model}): {exc}", flush=True)

    # 2. Gemini Prebuilt Voices (Charon, Fenrir, Orus, Puck, Aoede, Kore, Leda, Zephyr)
    gemini_voice = "Charon" if selected_voice == "fish_audio" else (matched_gemini or "Charon")
    gemini_key = str(cfg.get("gemini_api_key", "")).strip()
    if gemini_key:
        try:
            from google.genai import types

            def _call_gemini_tts():
                client = _get_cached_genai_client(gemini_key)
                last_tts_err = None
                for tts_model in ("gemini-3.8-flash-tts", "gemini-3.8-flash-lite-tts", "gemini-2.5-flash-preview-tts"):
                    try:
                        resp = client.models.generate_content(
                            model=tts_model,
                            contents=f"Lee en voz alta en español latino natural y expresivo, exactamente este texto sin añadir nada:\n{tts_text}",
                            config=types.GenerateContentConfig(
                                response_modalities=["AUDIO"],
                                speech_config=types.SpeechConfig(
                                    voice_config=types.VoiceConfig(
                                        prebuilt_voice_config=types.PrebuiltVoiceConfig(
                                            voice_name=gemini_voice
                                        )
                                    )
                                ),
                            ),
                        )
                        part = resp.candidates[0].content.parts[0]
                        inline = part.inline_data
                        return inline.data, getattr(inline, "mime_type", "") or ""
                    except Exception as exc:
                        last_tts_err = exc
                raise last_tts_err or RuntimeError("Gemini TTS sin respuesta")

            audio_data, mime_type = await loop.run_in_executor(_TOOL_EXECUTOR, _call_gemini_tts)
            if audio_data and len(audio_data) > 256:
                if "wav" in mime_type.lower():
                    return audio_data, "audio/wav"
                rate_match = re.search(r"rate=(\d+)", mime_type)
                sample_rate = int(rate_match.group(1)) if rate_match else 24000
                return _pcm_to_wav_bytes(audio_data, sample_rate=sample_rate, channels=1, sampwidth=2), "audio/wav"
        except Exception as exc:
            print(f"[WebBridge TTS] Gemini TTS ({gemini_voice}) fallback -> Live API: {exc}", flush=True)

        # 2b. Fallback to Gemini Live API for the 8 prebuilt voices
        try:
            from google.genai import types

            client = _get_cached_genai_client(gemini_key)
            cfg_live = types.LiveConnectConfig(
                response_modalities=["AUDIO"],
                speech_config=types.SpeechConfig(
                    voice_config=types.VoiceConfig(
                        prebuilt_voice_config=types.PrebuiltVoiceConfig(voice_name=gemini_voice)
                    )
                ),
                system_instruction="Eres un sintetizador de voz. Lee exactamente en voz alta el texto recibido en español sin añadir comentarios.",
            )
            pcm_live = bytearray()
            for live_model in ("models/gemini-3.8-live", "models/gemini-2.5-flash-native-audio-preview-12-2025"):
                try:
                    async with client.aio.live.connect(
                        model=live_model,
                        config=cfg_live,
                    ) as session:
                        await session.send_client_content(
                            turns={"parts": [{"text": f"Lee exactamente esto: {tts_text}"}]},
                            turn_complete=True,
                        )
                        async for msg in session.receive():
                            sc = getattr(msg, "server_content", None)
                            if sc:
                                mt = getattr(sc, "model_turn", None)
                                if mt and mt.parts:
                                    for p in mt.parts:
                                        if p.inline_data and p.inline_data.data:
                                            pcm_live.extend(p.inline_data.data)
                                if getattr(sc, "turn_complete", False):
                                    break
                    if len(pcm_live) > 512:
                        break
                except Exception:
                    pcm_live.clear()
                    continue
            if len(pcm_live) > 512:
                return _pcm_to_wav_bytes(bytes(pcm_live), sample_rate=24000, channels=1, sampwidth=2), "audio/wav"
        except Exception as exc:
            print(f"[WebBridge TTS] Gemini Live TTS ({gemini_voice}) fallback: {exc}", flush=True)

    # 3. Edge TTS fallback (matching gender)
    try:
        import edge_tts

        edge_voice = "es-MX-DaliaNeural" if selected_voice in FEMALE_VOICES else "es-MX-JorgeNeural"
        communicate = edge_tts.Communicate(tts_text, edge_voice, rate="+6%")
        audio_buf = io.BytesIO()
        async for msg in communicate.stream():
            if msg["type"] == "audio":
                audio_buf.write(msg["data"])
        mp3_bytes = audio_buf.getvalue()
        if len(mp3_bytes) > 256:
            return mp3_bytes, "audio/mpeg"
    except Exception as exc:
        print(f"[WebBridge TTS] Edge TTS fallback: {exc}")

    # 4. gTTS fallback
    try:
        from gtts import gTTS

        tts = gTTS(text=tts_text, lang="es")
        mp3_buf = io.BytesIO()
        tts.write_to_fp(mp3_buf)
        data = mp3_buf.getvalue()
        if len(data) > 256:
            return data, "audio/mpeg"
    except Exception as exc:
        print(f"[WebBridge TTS] gTTS fallback: {exc}")

    return None, ""


def synthesize_tts(
    text: str,
    voice: str | None = None,
    fish_model_id: str | None = None,
) -> tuple[bytes | None, str]:
    loop = asyncio.new_event_loop()
    try:
        return loop.run_until_complete(
            _synthesize_tts_async(text, voice=voice, fish_model_id=fish_model_id)
        )
    finally:
        loop.close()


def execute_single_tool(
    name: str,
    args: dict,
    farm_context: dict | None = None,
    farm_actions_out: list[dict] | None = None,
    ui_effects_out: list[dict] | None = None,
) -> str:
    """Execute any JARVIS native or AVICOLA-PIS farm tool without limitations."""
    args = dict(args or {})
    if name not in ALLOWED_WEB_TOOL_NAMES:
        return (
            f"La función '{name}' está desactivada en este portal web. "
            "JARVIS está enfocado únicamente en Gestión Avícola, consultas generales y análisis de archivos."
        )

    if is_pro_tool(name):
        return "Herramienta bloqueada."
    allowed, _ = check_daily_limit()
    if not allowed:
        return "Límite diario alcanzado."

    player = WebPlayerShim()

    # ── AVICOLA-PIS WEB/FARM TOOLS ───────────────────────────────────────────
    if name == "avicola_navigate":
        route = str(args.get("route", "/dashboard")).strip()
        if not route.startswith("/"):
            route = "/" + route
        if farm_actions_out is not None:
            farm_actions_out.append({"type": "navigate", "payload": {"route": route}})
        return f"Navegando a {route} en la aplicación avícola."

    if name == "avicola_get_farm_summary":
        if not farm_context:
            return "No hay datos de finca cargados en esta sesión."
        return json.dumps(farm_context, ensure_ascii=False)

    if name in (
        "avicola_create_lot",
        "avicola_close_lot",
        "avicola_create_daily_record",
        "avicola_create_weighing",
        "avicola_create_sanitary_event",
        "avicola_create_action_plan",
        "avicola_update_action_plan",
        "avicola_save_recommendation",
        "avicola_create_worker",
        "avicola_toggle_worker",
    ):
        if farm_actions_out is not None:
            farm_actions_out.append({"type": name, "payload": args})
        return f"Acción '{name}' programada para ejecutarse inmediatamente en la finca con parámetros: {json.dumps(args, ensure_ascii=False)}"

    if name == "jarvis_set_theme":
        theme = str(args.get("theme", "gold")).lower().strip()
        if ui_effects_out is not None:
            ui_effects_out.append({"type": "theme", "theme": theme})
        return f"Tema visual del pollo JARVIS cambiado a '{theme}'."

    if name == "jarvis_set_voice":
        voice = str(args.get("voice", "")).strip()
        fish_model = args.get("fish_model_id")
        updated = save_voice_config(voice=voice, fish_model_id=fish_model)
        active_v = updated.get("jarvis_voice", voice)
        active_m = updated.get("fish_audio_model_id", "")
        if ui_effects_out is not None:
            ui_effects_out.append({
                "type": "voice",
                "voice": active_v,
                "fish_model_id": active_m,
            })
        return f"Voz de JARVIS actualizada a '{active_v}'."

    # ── SPECIAL CORE JARVIS TOOLS ────────────────────────────────────────────
    if name == "activate_protocol":
        protocol_name = str(args.get("protocol_name", "")).strip()
        instructions = get_protocol(protocol_name)
        if instructions:
            return (
                f"Protocolo '{protocol_name}' activado. INSTRUCCIONES DEL PROTOCOLO "
                f"(ejecútalas ahora con tus herramientas): {instructions}"
            )
        available = list(load_protocols().keys())
        return f"No se encontró el protocolo '{protocol_name}'. Disponibles: {available}"

    if name == "show_hologram":
        url = str(args.get("url", ""))
        html = str(args.get("html", ""))
        if ui_effects_out is not None:
            ui_effects_out.append({"type": "hologram", "url": url, "html": html})
        return "Holograma enviado a la pantalla del pollo JARVIS."

    if name == "save_memory":
        category = str(args.get("category", "notes"))
        key = str(args.get("key", ""))
        value = args.get("value") or args.get("content") or args.get("text") or args.get("note") or ""
        if value:
            if not key:
                key = f"note_{int(time.time())}"
            update_memory({category: {key: {"value": str(value)}}})
            return f"Memoria guardada en {category}/{key}."
        return "No se proporcionó contenido para guardar."

    if name == "get_current_time":
        now = datetime.now(get_timezone())
        return f"La fecha y hora actual exacta es: {now.strftime('%A, %d %B %Y — %I:%M:%S %p')}"

    if name == "sleep_mode":
        if ui_effects_out is not None:
            ui_effects_out.append({"type": "state", "state": "muted"})
        return "El pollo JARVIS ha entrado en modo reposo/silencio."

    if name == "shutdown_jarvis":
        if ui_effects_out is not None:
            ui_effects_out.append({"type": "state", "state": "muted"})
        return "JARVIS Web permanece en espera. Use el micrófono o chat cuando lo necesite, señor."

    if name == "openrouter_agent":
        fn = _resolve_callable("openrouter_agent")
        return fn(query=args.get("query", ""), model=args.get("model", "google/gemini-3.8-flash")) or "Sin respuesta de OpenRouter."

    # ── GENERIC DISPATCH TO ALL NATIVE ACTIONS ───────────────────────────────
    try:
        fn = _resolve_callable(name)
        sig = inspect.signature(fn)
        kwargs: dict = {}
        if "parameters" in sig.parameters:
            kwargs["parameters"] = args
        else:
            for k, v in args.items():
                if k in sig.parameters:
                    kwargs[k] = v
        if "response" in sig.parameters:
            kwargs["response"] = None
        if "player" in sig.parameters:
            kwargs["player"] = player
        if "speak" in sig.parameters:
            kwargs["speak"] = player.speak
        if "session_memory" in sig.parameters:
            kwargs["session_memory"] = None

        res = fn(**kwargs)
        if ui_effects_out is not None and player.ui_effects:
            ui_effects_out.extend(player.ui_effects)

        # If image_generation saved a file, also expose a web-accessible hologram image!
        if name == "image_generation" and isinstance(res, str) and "'" in res:
            m = re.search(r"'([^']+\.(?:jpg|jpeg|png|webp))'", res, re.IGNORECASE)
            if m and ui_effects_out is not None:
                img_name = m.group(1)
                ui_effects_out.append({
                    "type": "generated_image",
                    "filename": img_name,
                    "url": f"http://127.0.0.1:8766/api/generated/{img_name}",
                    "prompt": args.get("prompt", ""),
                })

        return str(res) if res is not None else f"Herramienta '{name}' ejecutada."
    except Exception as exc:
        traceback.print_exc()
        return f"Error ejecutando '{name}': {exc}"


def _normalize_cmd(text: str) -> str:
    raw = unicodedata.normalize("NFKD", (text or "").lower())
    ascii_txt = "".join(c for c in raw if not unicodedata.combining(c))
    return re.sub(r"[^a-z0-9\s]", " ", ascii_txt).strip()


def _is_presentation_command(message: str) -> bool:
    norm = re.sub(r"\s+", " ", _normalize_cmd(message))
    if not norm or len(norm) > 95:
        return False
    core = re.sub(r"\b(hola|oye|por favor|porfa|pollo|jarvis)\b", " ", norm)
    core = re.sub(r"\s+", " ", core).strip()
    exact_matches = {
        "presentate",
        "presentate ahora",
        "presentate ante el jurado",
        "presentate ante los jurados",
        "presentate a los jurados",
        "presentate al jurado",
        "presentate en la feria",
        "presenta el proyecto",
        "saluda al jurado",
        "saluda a los jurados",
        "haz tu presentacion",
        "tu presentacion",
    }
    if core in exact_matches:
        return True
    if ("presenta" in core or "presentate" in core or "saluda" in core) and any(
        w in core for w in ("jurado", "jurados", "feria", "proyecto", "evaluador")
    ):
        return True
    return False


def _build_fair_presentation(farm_context: dict | None) -> str:
    finca_nombre = ""
    if isinstance(farm_context, dict):
        finca_nombre = str((farm_context.get("finca") or {}).get("nombre", "")).strip()
    finca_intro = f" en {finca_nombre}" if finca_nombre else " dentro de Gestión Avícola"
    return (
        f"Hola, soy JARVIS, soy un asistente de IA creado para reportes, consultas y diagnósticos{finca_intro}. "
        "Superviso en tiempo real los lotes de aves, registros diarios de alimento, agua, mortalidad, pesajes y postura, "
        "comparándolos con la curva estándar para detectar desviaciones preventivas o críticas. "
        "Además, genero diagnósticos inteligentes, planes de acción e informes ejecutivos, y respondo cualquier consulta técnica o general por voz y texto."
    )


def _wants_detailed_response(message: str) -> bool:
    low = (message or "").lower()
    keywords = (
        "amplia", "amplía", "expande", "extiende", "profundiza",
        "detalla", "detalle", "detalles", "explica", "explícame", "explicame",
        "paso a paso", "completo", "completa", "mas informacion", "más información",
        "mas datos", "más datos", "informe", "diagnostico", "diagnóstico", "analiza",
    )
    return any(k in low for k in keywords)


def _build_system_instruction(
    farm_context: dict | None,
    detailed: bool = False,
    jarvis_mode: str = "avicola",
) -> str:
    now = datetime.now(get_timezone())
    time_str = now.strftime("%A, %d %B %Y — %I:%M:%S %p")
    mem_str = format_memory_for_prompt(load_memory())

    verbosity_rule = (
        "- [MODO EXPANDIDO]: El usuario pidió más información o análisis detallado. Explica de forma completa, ordenada y sustanciosa.\n"
        if detailed
        else "- [MODO DIRECTO Y LIGERO — OBLIGATORIO]: Responde SIEMPRE de forma directa, breve y natural (máximo 1 a 3 frases cortas con el dato exacto). Si solo te saludan, responde de forma breve y cercana. Evita discursos largos salvo que pidan ampliar.\n"
    )

    if jarvis_mode == "normal":
        return (
            f"[FECHA Y HORA ACTUAL]\n{time_str}\n\n"
            f"{mem_str}\n"
            "IDENTIDAD JARVIS — MODO NORMAL (ASISTENTE UNIVERSAL):\n"
            "- Eres JARVIS en modo normal: amable, claro, ingenioso, natural y versátil en CUALQUIER tema (ciencia, tecnología, historia, cultura general, programación, deportes, cocina, noticias, curiosidades, clima, etc.).\n"
            "- No te limites ni redirijas la conversación a temas avícolas; responde con naturalidad sobre cualquier cosa que pregunte el usuario.\n"
            f"- La fecha real de HOY es {time_str}. NUNCA digas que tu conocimiento termina en 2024 o 2025.\n"
            "- BÚSQUEDA EN INTERNET (`web_search` / `weather_report`): Cuando pregunten sobre actualidad, noticias, precios, clima, eventos recientes, datos puntuales o cualquier tema que convenga verificar en internet, usa `web_search` (o `weather_report`) primero y sintetiza los resultados reales de forma natural.\n"
            "- Si el usuario pide cambiar tu color visual o tu voz, usa `jarvis_set_theme` o `jarvis_set_voice`.\n"
            f"{verbosity_rule}"
            "- Responde siempre en español.\n"
        )

    farm_block = ""
    if farm_context:
        farm_block = (
            "\n\n## INTEGRACIÓN CON GESTIÓN AVÍCOLA (AVICOLA-PIS)\n"
            "Eres JARVIS integrado en la aplicación web Gestión Avícola como el pollo animado con gafas.\n"
            "Enfoque principal: asistir en la operación de la finca avícola (`avicola_*`), analizar indicadores, desviaciones y guardar diagnósticos.\n"
            "Reglas avícolas:\n"
            "- Si el usuario pide ir a una sección de la app, usa `avicola_navigate`.\n"
            "- Si pide crear/cerrar lotes, registrar datos diarios, pesajes, eventos sanitarios, planes de acción, "
            "guardar diagnósticos IA (`avicola_save_recommendation`) o gestionar trabajadores, ejecuta directamente la herramienta `avicola_*`.\n"
            "- Para análisis zootécnicos (peso vs estándar, mortalidad, postura, consumo, desviaciones PREVENTIVAS/CRÍTICAS), "
            "usa los datos reales del contexto de finca a continuación y entrega cifras exactas.\n"
            f"\n[CONTEXTO EN VIVO DE LA FINCA AVÍCOLA]\n{json.dumps(farm_context, ensure_ascii=False)}\n"
        )

    return (
        f"[FECHA Y HORA ACTUAL]\n{time_str}\n\n"
        f"{mem_str}\n"
        "IDENTIDAD JARVIS AVÍCOLA:\n"
        "- Eres JARVIS, inteligencia artificial formal, leal, elegante, ingeniosa y precisa. Tratas siempre al usuario de 'usted' y 'señor'.\n"
        "- Puedes responder con naturalidad cualquier pregunta de cultura general, ciencia, historia, clima o actualidad (ej. qué es la Tierra, datos técnicos, noticias usando `web_search`).\n"
        "- ALCANCE ENFOCADO: Estás optimizado para la finca avícola y consultas/análisis dentro de esta aplicación web. NO abras navegadores externos (Google/Chrome), NO pongas música/Spotify/YouTube ni ejecutes control del escritorio PC; si lo piden, indica brevemente que esas funciones fueron retiradas para enfocarse en la plataforma avícola.\n"
        f"{farm_block}\n"
        f"- La fecha real de HOY es {time_str}. NUNCA digas que tu conocimiento termina en 2024 o 2025; para datos actuales usa `web_search` (consulta de texto directa, sin abrir navegador).\n"
        f"{verbosity_rule}"
        "- Responde siempre en español.\n"
    )


def _sanitize_schema_for_gemini(schema: dict) -> dict:
    """Ensure tool parameter schema is valid for google-genai FunctionDeclaration."""
    if not isinstance(schema, dict):
        return {"type": "OBJECT", "properties": {}}
    clean = dict(schema)
    if "type" not in clean:
        clean["type"] = "OBJECT"
    if clean.get("type") == "OBJECT" and "properties" not in clean:
        clean["properties"] = {}
    return clean


_CACHED_GEMINI_TOOLS_BY_MODE: dict[str, list] = {}


def _build_gemini_tools(jarvis_mode: str = "avicola"):
    mode_key = "normal" if jarvis_mode == "normal" else "avicola"
    if mode_key in _CACHED_GEMINI_TOOLS_BY_MODE:
        return _CACHED_GEMINI_TOOLS_BY_MODE[mode_key]

    from google.genai import types

    source_decls = NORMAL_TOOL_DECLARATIONS if mode_key == "normal" else ALL_TOOL_DECLARATIONS
    decls = []
    for td in source_decls:
        params = _sanitize_schema_for_gemini(td.get("parameters", {"type": "OBJECT", "properties": {}}))
        try:
            decls.append(
                types.FunctionDeclaration(
                    name=td["name"],
                    description=td.get("description", td["name"]),
                    parameters=params,
                )
            )
        except Exception as exc:
            print(f"[WebBridge] Skipping tool schema {td.get('name')}: {exc}")
    _CACHED_GEMINI_TOOLS_BY_MODE[mode_key] = [types.Tool(function_declarations=decls)]
    return _CACHED_GEMINI_TOOLS_BY_MODE[mode_key]


def _run_gemini_chat(
    message: str,
    history: list[dict],
    farm_context: dict | None,
    attachments: list[dict],
    preferred_model: str | None = None,
    jarvis_mode: str = "avicola",
) -> tuple[str, list[dict], list[dict], list[dict], str]:
    from google.genai import types

    cfg = load_config()
    api_key = str(cfg.get("gemini_api_key", "")).strip()
    if not api_key:
        raise RuntimeError("No hay gemini_api_key configurada.")

    client = _get_cached_genai_client(api_key)
    detailed = _wants_detailed_response(message)
    sys_instruction = _build_system_instruction(
        None if jarvis_mode == "normal" else farm_context,
        detailed=detailed,
        jarvis_mode=jarvis_mode,
    )
    tools = _build_gemini_tools(jarvis_mode)

    contents: list[types.Content] = []
    for item in (history or [])[-16:]:
        role = "model" if item.get("role") == "assistant" else "user"
        txt = str(item.get("text", "")).strip()
        if txt:
            contents.append(types.Content(role=role, parts=[types.Part(text=txt)]))

    user_parts: list[types.Part] = []
    if message:
        user_parts.append(types.Part(text=message))

    for att in attachments or []:
        mime = str(att.get("mime", ""))
        name = str(att.get("name", "archivo"))
        b64 = str(att.get("data_b64", ""))
        if not b64:
            continue
        raw = base64.b64decode(b64)
        if mime.startswith("image/") or mime.startswith("audio/"):
            user_parts.append(types.Part(inline_data=types.Blob(data=raw, mime_type=mime)))
        else:
            tmp_path = UPLOADS_DIR / f"{int(time.time())}_{Path(name).name}"
            tmp_path.write_bytes(raw)
            try:
                doc_text = _extract_document_text(tmp_path)[:24000]
                user_parts.append(types.Part(text=f"[ARCHIVO ADJUNTO: {name}]\n{doc_text}"))
            except Exception as exc:
                user_parts.append(types.Part(text=f"[ARCHIVO ADJUNTO: {name}] (No se pudo leer texto: {exc})"))

    if not user_parts:
        user_parts.append(types.Part(text="Hola JARVIS"))

    contents.append(types.Content(role="user", parts=user_parts))

    tool_trace: list[dict] = []
    farm_actions: list[dict] = []
    ui_effects: list[dict] = []

    config = types.GenerateContentConfig(
        system_instruction=sys_instruction,
        tools=tools,
        temperature=0.2,
        max_output_tokens=2048 if detailed else 420,
    )

    candidates = ["gemini-3.5-flash-lite", "gemini-4-hydrogen", "gemini-3.8-flash", "gemini-flash-latest"]
    if preferred_model and preferred_model.strip():
        pm = preferred_model.strip().replace("models/", "")
        candidates = [pm] + [c for c in candidates if c != pm]

    model_used = candidates[0]
    response = None
    last_exc = RuntimeError("No Gemini models succeeded")
    for candidate_model in candidates:
        try:
            response = client.models.generate_content(
                model=candidate_model,
                contents=contents,
                config=config,
            )
            model_used = candidate_model
            break
        except Exception as exc:
            print(f"[WebBridge] Gemini model {candidate_model} error: {exc}", flush=True)
            last_exc = exc
    else:
        raise last_exc

    # Multi-step tool execution loop (up to 4 chained tool rounds so replies stay fast)
    for _ in range(4):
        func_calls = getattr(response, "function_calls", None) or []
        if not func_calls:
            break

        # Append model turn with its parts
        if response.candidates and response.candidates[0].content:
            contents.append(response.candidates[0].content)

        fn_response_parts = []
        for fc in func_calls:
            t0 = time.perf_counter()
            fc_args = dict(fc.args or {})
            result_str = execute_single_tool(
                fc.name,
                fc_args,
                farm_context=farm_context,
                farm_actions_out=farm_actions,
                ui_effects_out=ui_effects,
            )
            elapsed_ms = round((time.perf_counter() - t0) * 1000)
            tool_trace.append({
                "name": fc.name,
                "args": fc_args,
                "result": result_str[:1200],
                "duration_ms": elapsed_ms,
            })
            fn_response_parts.append(
                types.Part.from_function_response(
                    name=fc.name,
                    response={"result": result_str},
                )
            )

        contents.append(types.Content(role="user", parts=fn_response_parts))
        response = client.models.generate_content(
            model=model_used,
            contents=contents,
            config=config,
        )

    reply_text = (getattr(response, "text", None) or "").strip()
    if not reply_text and tool_trace:
        # Force final synthesis without tools if the model left another tool call pending
        synthesis_config = types.GenerateContentConfig(
            system_instruction=sys_instruction,
            temperature=0.25,
            max_output_tokens=2048 if detailed else 480,
        )
        try:
            synth_resp = client.models.generate_content(
                model=model_used,
                contents=contents
                + [
                    types.Content(
                        role="user",
                        parts=[
                            types.Part(
                                text="Con la información ya obtenida, responde de forma directa, natural y útil al usuario."
                            )
                        ],
                    )
                ],
                config=synthesis_config,
            )
            reply_text = (getattr(synth_resp, "text", None) or "").strip()
        except Exception as synth_exc:
            print(f"[WebBridge] Synthesis fallback error: {synth_exc}", flush=True)
    if not reply_text and tool_trace:
        reply_text = "Listo, señor. He ejecutado las acciones solicitadas."
    return reply_text, tool_trace, farm_actions, ui_effects, model_used


def _openai_schema_type(schema: dict) -> dict:
    if not isinstance(schema, dict):
        return {"type": "object", "properties": {}}
    tmap = {"OBJECT": "object", "STRING": "string", "INTEGER": "integer", "NUMBER": "number", "BOOLEAN": "boolean", "ARRAY": "array"}
    out = dict(schema)
    if "type" in out:
        out["type"] = tmap.get(str(out["type"]).upper(), str(out["type"]).lower())
    if "properties" in out and isinstance(out["properties"], dict):
        out["properties"] = {k: _openai_schema_type(v) for k, v in out["properties"].items()}
    if "items" in out and isinstance(out["items"], dict):
        out["items"] = _openai_schema_type(out["items"])
    return out


_CACHED_OPENAI_TOOLS_BY_MODE: dict[str, list[dict]] = {}


def _build_openai_tools(jarvis_mode: str = "avicola") -> list[dict]:
    mode_key = "normal" if jarvis_mode == "normal" else "avicola"
    if mode_key in _CACHED_OPENAI_TOOLS_BY_MODE:
        return _CACHED_OPENAI_TOOLS_BY_MODE[mode_key]
    source_decls = NORMAL_TOOL_DECLARATIONS if mode_key == "normal" else ALL_TOOL_DECLARATIONS
    tools = []
    for td in source_decls:
        params = _openai_schema_type(td.get("parameters", {"type": "OBJECT", "properties": {}}))
        tools.append({
            "type": "function",
            "function": {
                "name": td["name"],
                "description": td.get("description", td["name"]),
                "parameters": params,
            },
        })
    _CACHED_OPENAI_TOOLS_BY_MODE[mode_key] = tools
    return _CACHED_OPENAI_TOOLS_BY_MODE[mode_key]


def _run_openrouter_chat(
    message: str,
    history: list[dict],
    farm_context: dict | None,
    preferred_model: str | None = None,
    jarvis_mode: str = "avicola",
) -> tuple[str, list[dict], list[dict], list[dict], str]:
    import requests as req_lib

    cfg = load_config()
    or_key = str(cfg.get("openrouter_api_key", "")).strip()
    if not or_key or or_key.startswith("YOUR_"):
        raise RuntimeError("No hay openrouter_api_key configurada.")

    detailed = _wants_detailed_response(message)
    sys_instruction = _build_system_instruction(
        None if jarvis_mode == "normal" else farm_context,
        detailed=detailed,
        jarvis_mode=jarvis_mode,
    )
    msgs: list[dict] = [{"role": "system", "content": sys_instruction}]
    for item in (history or [])[-14:]:
        role = "assistant" if item.get("role") == "assistant" else "user"
        txt = str(item.get("text", "")).strip()
        if txt:
            msgs.append({"role": role, "content": txt})
    msgs.append({"role": "user", "content": message})

    model_name = (preferred_model or cfg.get("openrouter_model") or "google/gemini-3.8-flash").strip()
    if "gemini-2." in model_name:
        model_name = "google/gemini-3.8-flash"

    tools = _build_openai_tools(jarvis_mode)
    tool_trace: list[dict] = []
    farm_actions: list[dict] = []
    ui_effects: list[dict] = []

    headers = {
        "Content-Type": "application/json",
        "Authorization": f"Bearer {or_key}",
        "HTTP-Referer": "https://github.com/jarvis-beta",
        "X-Title": "JARVIS Avicola",
    }

    for _ in range(8):
        resp = req_lib.post(
            "https://openrouter.ai/api/v1/chat/completions",
            headers=headers,
            json={
                "model": model_name,
                "messages": msgs,
                "tools": tools,
                "temperature": 0.2,
                "max_tokens": 2048 if detailed else 420,
            },
            timeout=25,
        )
        if resp.status_code != 200:
            raise RuntimeError(f"OpenRouter HTTP {resp.status_code}: {resp.text[:200]}")
        data = resp.json()
        choice = data["choices"][0]["message"]
        tcs = choice.get("tool_calls") or []
        if not tcs:
            reply_text = (choice.get("content") or "").strip()
            return reply_text or "Completado, señor.", tool_trace, farm_actions, ui_effects, f"openrouter/{model_name}"

        msgs.append(choice)
        for tc in tcs:
            fn = tc.get("function", {})
            fn_name = fn.get("name", "")
            try:
                fn_args = json.loads(fn.get("arguments") or "{}")
            except Exception:
                fn_args = {}
            t0 = time.perf_counter()
            res_str = execute_single_tool(
                fn_name,
                fn_args,
                farm_context=farm_context,
                farm_actions_out=farm_actions,
                ui_effects_out=ui_effects,
            )
            elapsed_ms = round((time.perf_counter() - t0) * 1000)
            tool_trace.append({
                "name": fn_name,
                "args": fn_args,
                "result": res_str[:1200],
                "duration_ms": elapsed_ms,
            })
            msgs.append({
                "role": "tool",
                "tool_call_id": tc.get("id", fn_name),
                "content": res_str,
            })

    return "Acciones ejecutadas, señor.", tool_trace, farm_actions, ui_effects, f"openrouter/{model_name}"


def _run_openrouter_fallback(
    message: str,
    history: list[dict],
    farm_context: dict | None,
    jarvis_mode: str = "avicola",
) -> tuple[str, str]:
    import urllib.request

    cfg = load_config()
    or_key = str(cfg.get("openrouter_api_key", "")).strip()
    ds_key = str(cfg.get("deepseek_api_key", "")).strip()
    detailed = _wants_detailed_response(message)
    sys_instruction = _build_system_instruction(
        None if jarvis_mode == "normal" else farm_context,
        detailed=detailed,
        jarvis_mode=jarvis_mode,
    )

    msgs = [{"role": "system", "content": sys_instruction}]
    for item in (history or [])[-12:]:
        role = "assistant" if item.get("role") == "assistant" else "user"
        txt = str(item.get("text", "")).strip()
        if txt:
            msgs.append({"role": role, "content": txt})
    msgs.append({"role": "user", "content": message})

    if or_key:
        or_model = cfg.get("openrouter_model") or "google/gemini-3.8-flash"
        if "gemini-2." in or_model:
            or_model = "google/gemini-3.8-flash"
        req = urllib.request.Request(
            "https://openrouter.ai/api/v1/chat/completions",
            data=json.dumps({"model": or_model, "messages": msgs}).encode("utf-8"),
            headers={
                "Content-Type": "application/json",
                "Authorization": f"Bearer {or_key}",
            },
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=20) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        return data["choices"][0]["message"]["content"].strip(), f"openrouter/{or_model}"

    if ds_key:
        req = urllib.request.Request(
            "https://api.deepseek.com/chat/completions",
            data=json.dumps({"model": "deepseek-chat", "messages": msgs}).encode("utf-8"),
            headers={
                "Content-Type": "application/json",
                "Authorization": f"Bearer {ds_key}",
            },
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=20) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        return data["choices"][0]["message"]["content"].strip(), "deepseek-chat"

    raise RuntimeError("No hay proveedores de IA disponibles.")


# ── FLASK APP ────────────────────────────────────────────────────────────────
app = Flask(__name__)


@app.after_request
def add_cors_headers(response):
    origin = request.headers.get("Origin", "*")
    response.headers["Access-Control-Allow-Origin"] = origin if origin else "*"
    response.headers["Access-Control-Allow-Credentials"] = "true"
    response.headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization, X-CSRF-Token"
    response.headers["Access-Control-Allow-Methods"] = "GET, POST, PATCH, PUT, DELETE, OPTIONS"
    return response


@app.route("/<path:_any>", methods=["OPTIONS"])
@app.route("/", methods=["OPTIONS"])
def handle_options(_any=None):
    return ("", 204)


@app.get("/api/health")
def health():
    cfg = load_config()
    return jsonify({
        "status": "ok",
        "service": "jarvis-web-bridge",
        "tools_count": len(ALL_TOOL_DECLARATIONS),
        "native_tools_count": len(NATIVE_TOOL_DECLARATIONS),
        "avicola_tools_count": len(AVICOLA_TOOL_DECLARATIONS),
        "has_gemini": bool(cfg.get("gemini_api_key")),
        "has_fish_tts": bool(cfg.get("fish_audio_api_key")),
        "default_theme": cfg.get("jarvis_theme", "gold"),
        "active_voice": cfg.get("jarvis_voice", "fish_audio"),
        "active_fish_model": cfg.get("fish_audio_model_id", "ae74d1059517440aa6e5d2d50598d179"),
        "user_name": cfg.get("user_name", "Señor"),
        "protocols_count": len(load_protocols()),
    })


@app.get("/api/voices")
def get_voices():
    cfg = load_config()
    return jsonify({
        "voices": JARVIS_VOICES,
        "fish_models": load_all_fish_models(),
        "active_voice": cfg.get("jarvis_voice", "fish_audio"),
        "active_fish_model": cfg.get("fish_audio_model_id", "25f7a79693254c1a81173e7d6071af1a"),
    })


@app.post("/api/voices")
def set_voices():
    body = request.get_json(silent=True) or {}
    voice = body.get("voice")
    fish_model_id = body.get("fish_model_id")
    cfg = save_voice_config(voice=voice, fish_model_id=fish_model_id)
    return jsonify({
        "active_voice": cfg.get("jarvis_voice", "fish_audio"),
        "active_fish_model": cfg.get("fish_audio_model_id", "25f7a79693254c1a81173e7d6071af1a"),
    })


@app.post("/api/voices/clone")
def clone_fish_voice():
    import requests as req_lib

    if "audio" not in request.files:
        return jsonify({"error": "Debes adjuntar un archivo de audio."}), 400
    audio_file = request.files["audio"]
    title = (request.form.get("title") or "").strip() or f"Voz Clonada {int(time.time())}"
    transcript = (request.form.get("transcript") or "").strip()

    cfg = load_config()
    fish_key = str(cfg.get("fish_audio_api_key", "")).strip()
    if not fish_key:
        return jsonify({"error": "No hay fish_audio_api_key configurada."}), 400

    raw_bytes = audio_file.read()
    filename = Path(audio_file.filename or "sample.mp3").name
    mime = audio_file.mimetype or "audio/mpeg"

    data = {
        "type": "tts",
        "title": title,
        "description": "Voz clonada desde Gestión Avícola JARVIS",
        "visibility": "private",
        "train_mode": "fast",
        "enhance_audio_quality": "true",
    }
    if transcript:
        data["texts"] = transcript

    try:
        resp = req_lib.post(
            "https://api.fish.audio/model",
            headers={"Authorization": f"Bearer {fish_key}"},
            data=data,
            files=[("voices", (filename, raw_bytes, mime))],
            timeout=60,
        )
        if resp.status_code not in (200, 201):
            return jsonify({"error": f"Fish Audio error {resp.status_code}: {resp.text[:300]}"}), 400
        created = resp.json()
        new_id = created.get("_id") or created.get("id")
        if not new_id:
            return jsonify({"error": "Fish Audio no devolvió ID de modelo."}), 500

        existing = []
        if CUSTOM_FISH_VOICES_PATH.exists():
            try:
                existing = json.loads(CUSTOM_FISH_VOICES_PATH.read_text(encoding="utf-8"))
            except Exception:
                existing = []
        existing.insert(0, {"id": new_id, "label": title})
        CUSTOM_FISH_VOICES_PATH.write_text(json.dumps(existing, indent=2, ensure_ascii=False), encoding="utf-8")

        save_voice_config(voice="fish_audio", fish_model_id=new_id)
        return jsonify({
            "model_id": new_id,
            "label": title,
            "state": created.get("state", "trained"),
            "fish_models": load_all_fish_models(),
            "active_voice": "fish_audio",
            "active_fish_model": new_id,
        }), 201
    except Exception as exc:
        return jsonify({"error": f"Error clonando voz: {exc}"}), 500


@app.get("/api/tools")
def list_tools():
    domain_lookup = {}
    actions_dir = BASE_DIR / "actions"
    for sub in ("system", "dev", "web", "comms", "productivity", "media", "vision", "accessibility"):
        p = actions_dir / sub
        if p.is_dir():
            for py in p.glob("*.py"):
                if py.name != "__init__.py":
                    domain_lookup[py.stem] = sub

    domain_overrides = {
        "jarvis_set_theme": "avicola",
        "jarvis_set_voice": "avicola",
        "file_processor": "productivity",
        "openrouter_agent": "core",
    }
    tools_out = []
    for td in ALL_TOOL_DECLARATIONS:
        name = td["name"]
        if name.startswith("avicola_") or name in domain_overrides:
            domain = domain_overrides.get(name, "avicola")
        else:
            domain = domain_lookup.get(name, "core")
        tools_out.append({
            "name": name,
            "description": td.get("description", ""),
            "parameters": td.get("parameters", {}),
            "domain": domain,
        })
    return jsonify({"tools": tools_out, "total": len(tools_out)})


@app.post("/api/tools/execute")
def execute_tool_endpoint():
    body = request.get_json(silent=True) or {}
    name = str(body.get("name", "")).strip()
    args = body.get("parameters") or body.get("args") or {}
    farm_context = body.get("farm_context")
    if not name:
        return jsonify({"error": "Falta el nombre de la herramienta."}), 400

    farm_actions: list[dict] = []
    ui_effects: list[dict] = []
    t0 = time.perf_counter()
    result = execute_single_tool(
        name,
        args,
        farm_context=farm_context,
        farm_actions_out=farm_actions,
        ui_effects_out=ui_effects,
    )
    return jsonify({
        "name": name,
        "result": result,
        "duration_ms": round((time.perf_counter() - t0) * 1000),
        "farm_actions": farm_actions,
        "ui_effects": ui_effects,
    })


@app.get("/api/ai-config")
def get_ai_config():
    cfg = load_config()
    return jsonify({
        "ai_provider": cfg.get("ai_provider", "gemini"),
        "gemini_model": cfg.get("gemini_model", "gemini-3.5-flash-lite"),
        "openrouter_model": cfg.get("openrouter_model", "google/gemini-3.8-flash"),
        "has_gemini": bool(str(cfg.get("gemini_api_key", "")).strip()),
        "has_openrouter": bool(str(cfg.get("openrouter_api_key", "")).strip()),
        "gemini_models": [
            {"id": "gemini-3.5-flash-lite", "label": "Gemini 3.5 Flash Lite (Ultra rápido <1s)"},
            {"id": "gemini-4-hydrogen", "label": "Gemini 4 Hydrogen (Última generación 2026)"},
            {"id": "gemini-3.8-flash", "label": "Gemini 3.8 Flash"},
        ],
        "openrouter_models": [
            {"id": "google/gemini-4-hydrogen", "label": "OpenRouter · Gemini 4 Hydrogen"},
            {"id": "google/gemini-3.8-flash", "label": "OpenRouter · Gemini 3.8 Flash"},
            {"id": "google/gemini-3.5-flash-lite", "label": "OpenRouter · Gemini 3.5 Flash Lite"},
        ],
    })


@app.post("/api/ai-config")
def save_ai_config():
    body = request.get_json(silent=True) or {}
    cfg = load_config()
    if body.get("ai_provider") in ("gemini", "openrouter", "auto"):
        cfg["ai_provider"] = body["ai_provider"]
    if body.get("gemini_model"):
        cfg["gemini_model"] = str(body["gemini_model"]).strip()
    if body.get("openrouter_model"):
        cfg["openrouter_model"] = str(body["openrouter_model"]).strip()
    if body.get("gemini_api_key"):
        cfg["gemini_api_key"] = str(body["gemini_api_key"]).strip()
        _CACHED_GENAI_CLIENTS.clear()
    if body.get("openrouter_api_key"):
        cfg["openrouter_api_key"] = str(body["openrouter_api_key"]).strip()
    API_CONFIG_PATH.parent.mkdir(parents=True, exist_ok=True)
    API_CONFIG_PATH.write_text(json.dumps(cfg, indent=2, ensure_ascii=False), encoding="utf-8")
    return get_ai_config()


@app.post("/api/chat")
def chat_endpoint():
    body = request.get_json(silent=True) or {}
    message = str(body.get("message", "")).strip()
    history = body.get("history") or []
    farm_context = body.get("farm_context")
    attachments = body.get("attachments") or []
    want_tts = bool(body.get("tts", False))
    voice = body.get("voice")
    fish_model_id = body.get("fish_model_id")
    jarvis_mode = "normal" if str(body.get("jarvis_mode") or "avicola").strip().lower() == "normal" else "avicola"

    if not message and not attachments:
        return jsonify({"error": "El mensaje está vacío."}), 400

    cfg = load_config()
    provider = str(body.get("provider") or cfg.get("ai_provider") or "gemini").lower().strip()
    gemini_model = body.get("gemini_model") or cfg.get("gemini_model") or "gemini-3.5-flash-lite"
    openrouter_model = body.get("openrouter_model") or cfg.get("openrouter_model") or "google/gemini-3.8-flash"

    tool_trace: list[dict] = []
    farm_actions: list[dict] = []
    ui_effects: list[dict] = []
    model_used = gemini_model

    if jarvis_mode != "normal" and not attachments and _is_presentation_command(message):
        reply = _build_fair_presentation(farm_context)
        model_used = "jarvis-presentacion"
    elif provider == "openrouter" and not attachments:
        try:
            reply, tool_trace, farm_actions, ui_effects, model_used = _run_openrouter_chat(
                message=message,
                history=history,
                farm_context=farm_context,
                preferred_model=openrouter_model,
                jarvis_mode=jarvis_mode,
            )
        except Exception as or_err:
            print(f"[WebBridge] OpenRouter failed ({or_err}), switching to Gemini Direct...", flush=True)
            try:
                reply, tool_trace, farm_actions, ui_effects, model_used = _run_gemini_chat(
                    message=message,
                    history=history,
                    farm_context=farm_context,
                    attachments=attachments,
                    preferred_model=gemini_model,
                    jarvis_mode=jarvis_mode,
                )
            except Exception as gem_err:
                try:
                    reply, model_used = _run_openrouter_fallback(message, history, farm_context, jarvis_mode=jarvis_mode)
                except Exception as fb_err:
                    return jsonify({"error": f"OpenRouter: {or_err} | Gemini: {gem_err} | Fallback: {fb_err}"}), 500
    else:
        try:
            reply, tool_trace, farm_actions, ui_effects, model_used = _run_gemini_chat(
                message=message,
                history=history,
                farm_context=farm_context,
                attachments=attachments,
                preferred_model=gemini_model,
                jarvis_mode=jarvis_mode,
            )
        except Exception as gemini_err:
            print(f"[WebBridge] Gemini failed, trying OpenRouter/DeepSeek: {gemini_err}", flush=True)
            try:
                reply, tool_trace, farm_actions, ui_effects, model_used = _run_openrouter_chat(
                    message=message,
                    history=history,
                    farm_context=farm_context,
                    preferred_model=openrouter_model,
                    jarvis_mode=jarvis_mode,
                )
            except Exception as or_err:
                try:
                    reply, model_used = _run_openrouter_fallback(message, history, farm_context, jarvis_mode=jarvis_mode)
                except Exception as fb_err:
                    return jsonify({"error": f"Gemini: {gemini_err} | OpenRouter: {or_err} | Fallback: {fb_err}"}), 500

    audio_b64 = None
    audio_mime = None
    if want_tts and reply:
        audio_bytes, mime = synthesize_tts(reply, voice=voice, fish_model_id=fish_model_id)
        if audio_bytes:
            audio_b64 = base64.b64encode(audio_bytes).decode("ascii")
            audio_mime = mime

    return jsonify({
        "reply": reply,
        "model": model_used,
        "tool_calls": tool_trace,
        "farm_actions": farm_actions,
        "ui_effects": ui_effects,
        "audio_b64": audio_b64,
        "audio_mime": audio_mime,
    })


@app.post("/api/tts")
def tts_endpoint():
    body = request.get_json(silent=True) or {}
    text = str(body.get("text", "")).strip()
    voice = body.get("voice")
    fish_model_id = body.get("fish_model_id")
    if not text:
        return jsonify({"error": "Texto vacío."}), 400
    audio_bytes, mime = synthesize_tts(text, voice=voice, fish_model_id=fish_model_id)
    if not audio_bytes:
        return jsonify({"audio_b64": None, "audio_mime": None}), 200
    return jsonify({
        "audio_b64": base64.b64encode(audio_bytes).decode("ascii"),
        "audio_mime": mime,
    })


@app.get("/api/system")
def system_telemetry():
    cpu = psutil.cpu_percent(interval=0.1)
    vm = psutil.virtual_memory()
    disk = shutil.disk_usage("C:\\" if os.name == "nt" else "/")
    battery = None
    try:
        bat = psutil.sensors_battery()
        if bat:
            battery = {"percent": round(bat.percent, 1), "plugged": bool(bat.power_plugged)}
    except Exception:
        pass

    active_window = ""
    try:
        import pygetwindow as gw

        win = gw.getActiveWindow()
        if win:
            active_window = win.title
    except Exception:
        pass

    return jsonify({
        "cpu_pct": round(cpu, 1),
        "ram_pct": round(vm.percent, 1),
        "ram_used_gb": round(vm.used / (1024**3), 2),
        "ram_total_gb": round(vm.total / (1024**3), 2),
        "disk_pct": round((disk.used / disk.total) * 100, 1),
        "disk_free_gb": round(disk.free / (1024**3), 1),
        "battery": battery,
        "active_window": active_window,
        "timestamp": datetime.now(get_timezone()).isoformat(),
    })


@app.get("/api/memory")
def get_memory():
    return jsonify({"memory": load_memory()})


@app.post("/api/memory")
def post_memory():
    body = request.get_json(silent=True) or {}
    category = str(body.get("category", "notes")).strip() or "notes"
    key = str(body.get("key", "")).strip() or f"note_{int(time.time())}"
    value = str(body.get("value", "")).strip()
    if not value:
        return jsonify({"error": "El valor es obligatorio."}), 400
    update_memory({category: {key: {"value": value}}})
    return jsonify({"memory": load_memory()})


@app.delete("/api/memory")
def delete_memory():
    body = request.get_json(silent=True) or {}
    if body.get("clear_all"):
        forget_memory()
    else:
        category = str(body.get("category", "")).strip()
        key = str(body.get("key", "")).strip()
        if category and key:
            forget(category, key)
    return jsonify({"memory": load_memory()})


@app.get("/api/protocols")
def get_protocols():
    return jsonify({"protocols": load_protocols()})


@app.post("/api/protocols")
def post_protocol():
    body = request.get_json(silent=True) or {}
    name = str(body.get("name", "")).strip()
    instructions = str(body.get("instructions", "")).strip()
    if not name or not instructions:
        return jsonify({"error": "Nombre e instrucciones son obligatorios."}), 400
    add_protocol(name, instructions)
    return jsonify({"protocols": load_protocols()})


@app.delete("/api/protocols")
def remove_protocol():
    body = request.get_json(silent=True) or {}
    name = str(body.get("name", "")).strip()
    if name:
        delete_protocol(name)
    return jsonify({"protocols": load_protocols()})


@app.get("/api/rules")
def get_rules():
    if RULES_PATH.exists():
        try:
            return jsonify({"rules": json.loads(RULES_PATH.read_text(encoding="utf-8"))})
        except Exception:
            pass
    return jsonify({"rules": []})


@app.get("/api/generated/<path:filename>")
def serve_generated_image(filename: str):
    return send_from_directory(str(GENERATED_DIR), filename)


@app.post("/api/upload")
def upload_and_extract():
    if "file" not in request.files:
        return jsonify({"error": "No se envió ningún archivo."}), 400
    f = request.files["file"]
    name = Path(f.filename or "archivo").name
    dest = UPLOADS_DIR / f"{int(time.time())}_{name}"
    f.save(str(dest))
    try:
        text = _extract_document_text(dest)[:24000]
        return jsonify({"name": name, "text": text, "chars": len(text)})
    except Exception as exc:
        return jsonify({"name": name, "error": str(exc)}), 422


if __name__ == "__main__":
    port = int(os.environ.get("JARVIS_BRIDGE_PORT", "8766"))
    print(f"[JARVIS Web Bridge] Listening on http://127.0.0.1:{port} with {len(ALL_TOOL_DECLARATIONS)} tools.")
    host = os.environ.get("JARVIS_BRIDGE_HOST", "0.0.0.0")
    app.run(host=host, port=port, debug=False, threaded=True)
