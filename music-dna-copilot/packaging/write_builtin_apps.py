#!/usr/bin/env python3
"""Write builtin_apps.json from MDNA_* environment variables (CI secrets).

Used by the desktop build so the app's "Sign in with …" buttons work without
any setup by the end user. Providers whose variables are empty are left out;
with no variables at all, no file is written and the app behaves as before.
See OWNER_SETUP.md for what each value is and where it comes from.
"""
from __future__ import annotations

import json
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TARGET = ROOT / "builtin_apps.json"

MAP = {
    "spotify": {"client_id": "MDNA_SPOTIFY_CLIENT_ID"},
    "youtube_music": {"client_id": "MDNA_GOOGLE_CLIENT_ID", "client_secret": "MDNA_GOOGLE_CLIENT_SECRET"},
    "lastfm": {"api_key": "MDNA_LASTFM_API_KEY"},
    "deezer": {"app_id": "MDNA_DEEZER_APP_ID", "secret": "MDNA_DEEZER_SECRET"},
    "apple_music": {"developer_token": "MDNA_APPLE_DEVELOPER_TOKEN"},
}


def main() -> int:
    data = {}
    for provider, fields in MAP.items():
        values = {name: os.environ.get(var, "").strip() for name, var in fields.items()}
        if all(values.values()):
            data[provider] = values
        elif any(values.values()):
            print(f"note: {provider} skipped, not all of {', '.join(fields.values())} are set")
    if not data:
        print("No built-in app keys set; the app will ask each user to set up their own apps.")
        return 0
    TARGET.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {TARGET.name} for: {', '.join(sorted(data))}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
