# -*- coding: utf-8 -*-
"""
file_processor.py — Universal File Processor for JARVIS.
Handles documents, images, PDFs, spreadsheets, and media files.
"""
import os
import sys
import json
import traceback
from pathlib import Path

def file_processor(parameters: dict, player=None, speak=None) -> str:
    """Processes uploaded or local files (PDFs, docs, images, spreadsheets, text)."""
    file_path = str(parameters.get("file_path", parameters.get("path", ""))).strip()
    action = str(parameters.get("action", parameters.get("operation", "summarize"))).lower().strip()
    instruction = str(parameters.get("instruction", parameters.get("query", ""))).strip()

    if not file_path:
        return "No se especifico ninguna ruta de archivo para procesar."

    p = Path(file_path)
    if not p.exists():
        # Try finding on Desktop or Downloads
        home = Path.home()
        for folder in [home / "Desktop", home / "Downloads", home / "Documents"]:
            candidate = folder / file_path
            if candidate.exists():
                p = candidate
                break

    if not p.exists():
        return f"El archivo '{file_path}' no fue encontrado en el sistema."

    ext = p.suffix.lower()
    try:
        # 1. Text & Code files
        if ext in (".txt", ".md", ".py", ".js", ".html", ".css", ".json", ".log", ".csv", ".xml"):
            text = p.read_text(encoding="utf-8", errors="replace")
            preview = text[:4000]
            msg = f"Archivo '{p.name}' leido ({len(text)} caracteres).\n\nContenido:\n{preview}"
            if player:
                player.write_log(f"Archivo {p.name} procesado.")
            return msg

        # 2. PDF & Office Documents
        elif ext in (".pdf", ".docx", ".xlsx"):
            try:
                from actions.document_manager import document_manager
                return document_manager({"action": "read", "path": str(p)}, player=player)
            except Exception:
                (os.startfile if hasattr(os, 'startfile') else (lambda *_a: None))(str(p))
                return f"Documento '{p.name}' abierto en su aplicacion correspondiente."

        # 3. Images & Media
        elif ext in (".png", ".jpg", ".jpeg", ".webp", ".bmp", ".gif", ".mp3", ".wav", ".mp4", ".mkv"):
            (os.startfile if hasattr(os, 'startfile') else (lambda *_a: None))(str(p))
            msg = f"Archivo multimedia '{p.name}' abierto para su visualizacion."
            if player:
                player.write_log(f"Multimedia {p.name} abierto.")
            return msg

        # 4. Default / Fallback
        else:
            (os.startfile if hasattr(os, 'startfile') else (lambda *_a: None))(str(p))
            return f"Archivo '{p.name}' abierto con la aplicacion predeterminada del sistema."

    except Exception as e:
        traceback.print_exc()
        return f"Error procesando el archivo '{p.name}': {e}"
