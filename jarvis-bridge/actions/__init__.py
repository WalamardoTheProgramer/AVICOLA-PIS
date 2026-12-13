# -*- coding: utf-8 -*-
"""
JARVIS Actions Package — Modular Domain Skills.
Subdomains:
  - system:         PC control, Windows settings, desktop, files, macros, updater.
  - dev:            Code assistant, auto programmer, dev agent, terminal, git.
  - web:            Browser control, web navigation, web search, youtube, maps.
  - comms:          WhatsApp, Telegram, Gmail, unified communications.
  - productivity:   Calendar, Google Drive, goals, scheduler, reminders, docs.
  - media:          Spotify, RGB lighting, smart home, image generation.
  - vision:         Screen vision, visual click, vision guardian, gestures, camera.
  - accessibility:  Task simplification, accessibility overlay, screen reader.

Backwards compatibility:
__path__ includes all subdomains so that legacy imports such as:
    from actions.desktop import desktop_control
    from actions.browser_control import browser_control
continue to work seamlessly alongside modern domain imports:
    from actions.system.desktop import desktop_control
    from actions.web.browser_control import browser_control
"""
import sys
import importlib
from pathlib import Path

_BASE_DIR = Path(__file__).resolve().parent

DOMAINS = [
    "system",
    "dev",
    "web",
    "comms",
    "productivity",
    "media",
    "vision",
    "accessibility"
]

# 1. Extend __path__ to allow direct submodule resolution across all subdomains
__path__ = [str(_BASE_DIR)]
for _sub in DOMAINS:
    _p = _BASE_DIR / _sub
    if _p.is_dir():
        __path__.append(str(_p))

# 2. Map file/tool names to their domain for fast dynamic lookup
_TOOL_DOMAIN_MAP = {}
for _sub in DOMAINS:
    _p = _BASE_DIR / _sub
    if _p.is_dir():
        for _py in _p.glob("*.py"):
            if _py.name != "__init__.py":
                _TOOL_DOMAIN_MAP[_py.stem] = _sub

def __getattr__(name: str):
    """Fallback attribute loader for legacy imports."""
    if name in DOMAINS:
        return importlib.import_module(f"actions.{name}")
    if name in _TOOL_DOMAIN_MAP:
        domain = _TOOL_DOMAIN_MAP[name]
        return importlib.import_module(f"actions.{domain}.{name}")
    raise AttributeError(f"module 'actions' has no attribute '{name}'")
