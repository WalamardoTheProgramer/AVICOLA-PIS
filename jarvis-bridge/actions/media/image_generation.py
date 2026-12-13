"""image_generation.py — Fast AI Image Generator for JARVIS."""
import os
import urllib.parse
import urllib.request
import time
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
OUTPUT_DIR = BASE_DIR / "assets" / "generated"

def image_generation(parameters: dict, player=None) -> str:
    """Genera una imagen con Inteligencia Artificial y la guarda localmente."""
    prompt = str(parameters.get("prompt", parameters.get("description", parameters.get("query", "")))).strip()
    if not prompt:
        return "Error: No se proporcionó ninguna descripción para generar la imagen."

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    filename = f"jarvis_img_{int(time.time())}.jpg"
    file_path = OUTPUT_DIR / filename

    if player:
        player.write_log(f"🎨 Generando imagen con IA: '{prompt}'...")

    try:
        encoded_prompt = urllib.parse.quote(prompt)
        url = f"https://image.pollinations.ai/prompt/{encoded_prompt}?width=1024&height=1024&nologo=true"
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        
        with urllib.request.urlopen(req, timeout=30) as resp:
            image_data = resp.read()

        file_path.write_bytes(image_data)

        # Mostrar en HUD holográfico si el player lo soporta
        if player and hasattr(player, "_win") and hasattr(player._win, "_holo_sig"):
            try:
                img_url = f"file:///{str(file_path).replace(os.sep, '/')}"
                html = f"<div style='text-align:center; padding:10px;'><img src='{img_url}' style='max-width:100%; border-radius:12px; border:2px solid #f59e0b;'><p style='color:#fde68a; font-family:sans-serif; margin-top:8px;'>{prompt}</p></div>"
                player._win._holo_sig.emit("", html)
            except Exception:
                pass

        # Abrir imagen en el visor de Windows
        try:
            (os.startfile if hasattr(os, 'startfile') else (lambda *_a: None))(file_path)
        except Exception:
            pass

        msg = f"¡Imagen generada con éxito y guardada como '{file_path.name}'!"
        if player:
            player.write_log(f"✅ {msg}")
        return msg
    except Exception as e:
        return f"Error al generar la imagen: {e}"

