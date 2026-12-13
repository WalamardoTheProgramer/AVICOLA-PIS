"""web_search.py — Real-time resilient web search for JARVIS."""
import urllib.parse
import urllib.request
import json
import re

def _clean_snippet(text: str) -> str:
    """Limpia y normaliza el texto de un snippet para que se lea de forma natural."""
    if not text:
        return ""
    # Reemplazar múltiples espacios en blanco por uno solo
    text = re.sub(r"\s+", " ", text).strip()
    return text

def web_search(parameters: dict, player=None) -> str:
    """Ejecuta una búsqueda real en la web y devuelve un resumen conciso y bien estructurado en español."""
    query = str(parameters.get("query", parameters.get("text", ""))).strip()
    if not query:
        return "Error: No se especificó ninguna consulta de búsqueda."

    if player:
        player.write_log(f"🔍 Buscando en la web: '{query}'...")

    results_text = []

    # 1. DuckDuckGo HTML Search (Rápido, confiable, resultados enriquecidos y limpios)
    try:
        import requests
        from bs4 import BeautifulSoup
        import urllib3
        urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)

        headers = {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
            "Accept-Language": "es-ES,es;q=0.9,en;q=0.8"
        }
        resp = requests.get(
            f"https://html.duckduckgo.com/html/?q={urllib.parse.quote(query)}",
            headers=headers,
            verify=False,
            timeout=8
        )
        if resp.status_code == 200:
            soup = BeautifulSoup(resp.text, "html.parser")
            for body in soup.find_all("div", class_="result__body")[:5]:
                title_el = body.find("a", class_="result__url") or body.find("h2", class_="result__title")
                title = title_el.get_text(separator=" ", strip=True) if title_el else ""
                snip_el = body.find("a", class_="result__snippet")
                snippet = snip_el.get_text(separator=" ", strip=True) if snip_el else ""
                
                clean_snip = _clean_snippet(snippet)
                if clean_snip and len(clean_snip) > 25:
                    if title and not title.startswith("http"):
                        clean_title = _clean_snippet(title)
                        results_text.append(f"• **{clean_title}**: {clean_snip}")
                    else:
                        results_text.append(f"• {clean_snip}")
    except Exception as e:
        pass

    # 2. DuckDuckGo Lite Fallback
    if not results_text:
        try:
            import requests
            from bs4 import BeautifulSoup
            headers = {
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
            }
            resp = requests.post(
                "https://lite.duckduckgo.com/lite/",
                data={"q": query},
                headers=headers,
                verify=False,
                timeout=7
            )
            if resp.status_code == 200:
                soup = BeautifulSoup(resp.text, "html.parser")
                for td in soup.find_all("td", class_="result-snippet")[:4]:
                    snip = td.get_text(separator=" ", strip=True)
                    clean_snip = _clean_snippet(snip)
                    if clean_snip and len(clean_snip) > 25:
                        results_text.append(f"• {clean_snip}")
        except Exception:
            pass

    # 3. Wikipedia Search API Fallback (Excelente para ciencia, historia y biografías)
    if not results_text or len(results_text) < 2:
        try:
            import requests
            from bs4 import BeautifulSoup
            url = f"https://es.wikipedia.org/w/api.php?action=query&list=search&srsearch={urllib.parse.quote(query)}&format=json"
            r = requests.get(url, headers={"User-Agent": "JarvisAssistant/1.0"}, verify=False, timeout=6)
            data = r.json()
            items = data.get("query", {}).get("search", [])
            for it in items[:3]:
                title = it.get("title", "")
                snippet_html = it.get("snippet", "")
                snippet = BeautifulSoup(snippet_html, "html.parser").get_text(separator=" ", strip=True)
                clean_snip = _clean_snippet(snippet)
                if clean_snip:
                    results_text.append(f"• **Wikipedia ({title})**: {clean_snip}")
        except Exception:
            pass

    if results_text:
        res_str = f"Resultados encontrados en internet para '{query}':\n" + "\n".join(results_text[:4])
        if player:
            player.write_log(f"✅ Búsqueda completada ({len(results_text)} fuentes encontradas).")
        return res_str

    return f"No se encontraron resultados web directos para '{query}'. Recomiendo intentar con términos más generales."
