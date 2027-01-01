"""
Environment validation helper for both the bot and control panel.

Usage:
    python3 scripts/validate_env.py

It loads the root .env (if present) and compares it against a curated list of
values that are needed to start. The script fails fast with a non‑zero exit code
when one is missing or set to a well-known placeholder. Everything else is kept
in the Control Panel (docs/settings.md) and only mentioned here.
"""

from __future__ import annotations

import os
import sys
from typing import Dict, List

from env_checks import (
    ENV_PATH, EXAMPLE_PATH, PLACEHOLDER_VALUES, _insecure, check_bot_key, check_lavalink, check_licence,
    check_main_keys, parse_env_file,
)

REQUIRED_KEYS = {
    "shared": [
        "DISCORD_CLIENT_ID",
        "NEXT_PUBLIC_DISCORD_CLIENT_ID",
        "DISCORD_CLIENT_SECRET",
        # Checked further by check_bot_key().
        "CONTROL_PANEL_API_KEY",
    ],
    "bot": [
        "REDIS_HOST",
        "REDIS_PORT",
        "REDIS_PASSWORD",
    ],
    "frontend": [
        "NEXT_PUBLIC_URL",
        "DATABASE_URL",
        "DATA_ENCRYPTION_KEY",
    ],
}
# Taken over from .env at the first start, afterwards only changed in the Control Panel.
# Lavalink is looked at by check_lavalink(): LAVALINK_NODES or LAVALINK_HOST/PORT/PASSWORD.
FIRST_START_KEYS = ["DISCORD_TOKEN", "SMTP_HOST", "SMTP_USER", "SMTP_PASS"]

def first_start_notes(env: Dict[str, str]) -> List[str]:
    """Names of values that are entered in the Control Panel if the first start does not find them here."""
    missing, insecure, errors = check_lavalink(env)
    return [key for key in FIRST_START_KEYS if _insecure(env.get(key, ""))] + missing + insecure + errors


def load_env() -> Dict[str, str]:
    """Merge values from .env, the current environment, and .env.example fallback."""
    env: Dict[str, str] = {}
    env.update(parse_env_file(EXAMPLE_PATH))
    env.update(parse_env_file(ENV_PATH))
    env.update({k: v for k, v in os.environ.items() if isinstance(v, str)})
    return env


def main() -> int:
    env = load_env()
    missing: Dict[str, list] = {group: [] for group in REQUIRED_KEYS}
    insecure: Dict[str, list] = {group: [] for group in REQUIRED_KEYS}

    for group, keys in REQUIRED_KEYS.items():
        for key in keys:
            value = env.get(key, "")
            if not value or value.strip() in PLACEHOLDER_VALUES:
                target = missing if not value else insecure
                target[group].append(key)

    key_errors = check_bot_key(env) + check_main_keys(env) + check_licence(env)
    notes = first_start_notes(env)
    if notes:
        print("Not in .env, or not usable. That is fine if they are in the Control Panel under Team, Settings:")
        print("  " + ", ".join(notes) + "\n")

    failures = (
        sum(len(entries) for entries in missing.values())
        + sum(len(entries) for entries in insecure.values())
        + len(key_errors)
    )
    if failures == 0:
        print("✅ Environment looks good. All critical secrets are populated.")
        return 0

    print("❌ Environment validation failed.\n")
    for error in key_errors:
        print(f"Invalid value: {error}\n")
    for label, bucket in (("Missing", missing), ("Placeholder/Unsafe", insecure)):
        filtered = {group: items for group, items in bucket.items() if items}
        if not filtered:
            continue
        print(f"{label} values:")
        for group, items in filtered.items():
            keys = ", ".join(sorted(items))
            print(f"  - {group}: {keys}")
        print()

    print("Hint: copy .env.example → .env and replace every placeholder with production-grade secrets.")
    return 1

if __name__ == "__main__":
    sys.exit(main())
