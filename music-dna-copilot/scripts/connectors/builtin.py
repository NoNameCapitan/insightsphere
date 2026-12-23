"""Built-in app credentials: the "Sign in" button without per-user setup.

Music services only hand out listening history to an app the user signs in to.
Normally each user registers their own free developer app once. If the person
who distributes Music DNA Copilot registers those apps instead, their public
app identifiers can ship with the program, and everyone else just clicks
"Sign in with Spotify" (or types a Last.fm user name).

Where the values come from, first match wins:
  1. the file named by MTR_BUILTIN_APPS;
  2. builtin_apps.json next to the program (the desktop build and the release
     zip include it when the distributor created one).

Only app identifiers are read here. A user's own setup and .env always win
over these values. Signing keys are refused on purpose: Apple's .p8 private
key never ships, only a ready developer token (which Apple designs to be
public inside MusicKit apps).
"""
from __future__ import annotations

import json
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
FILENAME = "builtin_apps.json"

# provider -> fields a distributor may ship, and which of them must be present.
ALLOWED = {
    "spotify": {"fields": ("client_id",), "required": ("client_id",)},
    "youtube_music": {"fields": ("client_id", "client_secret"), "required": ("client_id", "client_secret")},
    "deezer": {"fields": ("app_id", "secret"), "required": ("app_id", "secret")},
    "apple_music": {"fields": ("developer_token",), "required": ("developer_token",)},
    "lastfm": {"fields": ("api_key",), "required": ("api_key",)},
}
PLACEHOLDER_MARKERS = ("your_", "paste", "xxxx", "<", "example")


def path() -> Path:
    override = os.environ.get("MTR_BUILTIN_APPS", "").strip()
    return Path(override).expanduser() if override else ROOT / FILENAME


def _clean(provider: str, raw) -> dict:
    spec = ALLOWED.get(provider)
    if not spec or not isinstance(raw, dict):
        return {}
    out = {}
    for name in spec["fields"]:
        value = str(raw.get(name) or "").strip()
        if value and not any(m in value.lower() for m in PLACEHOLDER_MARKERS):
            out[name] = value
    return out if all(out.get(r) for r in spec["required"]) else {}


def load() -> dict:
    """{provider: config} for every complete entry; unreadable or partial entries are skipped."""
    try:
        data = json.loads(path().read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}
    if not isinstance(data, dict):
        return {}
    return {pid: cfg for pid in ALLOWED if (cfg := _clean(pid, data.get(pid)))}


def config(provider: str) -> dict:
    return load().get(provider, {})


def available() -> list[str]:
    return sorted(load())
