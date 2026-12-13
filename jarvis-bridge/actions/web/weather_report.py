"""weather_report.py — Clean weather forecasting action in Spanish for JARVIS."""
import urllib.request
import urllib.parse
import json

def weather_action(parameters: dict, player=None) -> str:
    """Obtiene el reporte del clima actual desde wttr.in en español."""
    city = str(parameters.get("city", parameters.get("location", "Lima"))).strip()
    if not city:
        city = "Lima"
        
    try:
        encoded_city = urllib.parse.quote(city)
        # wttr.in con lenguaje en español (?lang=es)
        url = f"https://wttr.in/{encoded_city}?format=%C+%t+%h+%w&lang=es"
        
        req = urllib.request.Request(
            url, 
            headers={"User-Agent": "curl/8.0.0"}
        )
        
        with urllib.request.urlopen(req, timeout=6) as response:
            data = response.read().decode("utf-8", errors="replace").strip()
            
        # Limpieza defensiva por si devuelve tags HTML
        if "<html" in data.lower() or "<div" in data.lower():
            import re
            data = re.sub(r'<[^>]+>', ' ', data)
            data = re.sub(r'\s+', ' ', data).strip()
            # Extraer solo la parte relevante
            if "°C" in data or "°F" in data:
                parts = [p.strip() for p in data.split() if any(c in p for c in ["°", "%", "km", "m/s"])]
                data = " ".join(parts[:5])
            
        report = f"Clima actual en {city}: {data}"
        if player:
            player.write_log(f"🌤️ {report}")
        return report
    except Exception as e:
        msg = f"No pude conectar con el servicio meteorológico para {city} en este momento."
        if player:
            player.write_log(f"⚠️ {msg} ({e})")
        return f"Señor, no pude obtener los datos del clima de {city} en este momento. Si lo desea, puedo buscarlo en la web."

