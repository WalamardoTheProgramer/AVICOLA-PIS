"""knowledge_base.py — Local knowledge and notes retrieval for JARVIS."""
import json
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent

def knowledge_base(parameters: dict, player=None) -> str:
    """Busca en notas, memoria a largo plazo y configuraciones locales del usuario."""
    query = str(parameters.get("query", parameters.get("text", ""))).lower().strip()
    if not query:
        return "Error: No se especificó ninguna consulta para la base de conocimiento."

    matches = []

    # 1. Buscar en memoria a largo plazo
    mem_file = BASE_DIR / "memory" / "long_term.json"
    if mem_file.exists():
        try:
            mem = json.loads(mem_file.read_text(encoding="utf-8"))
            for cat, items in mem.items():
                if isinstance(items, dict):
                    for k, v in items.items():
                        val_str = str(v)
                        if query in k.lower() or query in val_str.lower():
                            matches.append(f"[{cat.upper()}] {k}: {val_str}")
        except Exception:
            pass

    # 2. Buscar en reglas y protocolos
    rules_file = BASE_DIR / "config" / "rules.json"
    if rules_file.exists():
        try:
            rules = json.loads(rules_file.read_text(encoding="utf-8"))
            for r in rules:
                r_str = str(r)
                if query in r_str.lower():
                    matches.append(f"[REGLA] {r_str}")
        except Exception:
            pass

    if matches:
        res = f"Información encontrada en la base de conocimientos ({len(matches)} coincidencias):\n" + "\n".join(matches[:8])
    else:
        res = f"No se encontró información almacenada sobre '{query}' en la base de conocimiento local."

    if player:
        player.write_log(f"🧠 Base de Conocimiento: {res[:100]}")
    return res

