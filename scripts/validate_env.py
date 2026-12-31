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

import json
import os
import sys
from pathlib import Path
from typing import Dict, List, Tuple

ROOT = Path(__file__).resolve().parents[1]
ENV_PATH = ROOT / ".env"
EXAMPLE_PATH = ROOT / ".env.example"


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

SHORTEST_BOT_KEY = 16
# As in frontend/lib/key-check.ts.
SHORTEST_MAIN_KEY = 32
# Stands in bot/config.yml, so everybody knows it.
PUBLIC_BOT_KEYS = {"dev_control_panel_api_key"}

PLACEHOLDER_VALUES = {
    "",
    "changeme",
    "your_discord_bot_token",
    "discord_oauth_client_secret",
    "set-a-64-char-hex-secret",
    "smtp.example.com",
    "mailer@example.com",
    "sk_test_xxx",
    "whsec_xxx",
    "pk_test_xxx",
    "mysql://user:password@mysql:3306/vectobeat",
    "default_password",
    "youshallnotpass",
}


def parse_env_file(path: Path) -> Dict[str, str]:
    data: Dict[str, str] = {}
    if not path.exists():
        return data
    for raw_line in path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#"):
            continue
        if "=" not in line:
            continue
        key, value = line.split("=", 1)
        key = key.strip()
        if not key:
            continue
        value = value.strip().strip("'").strip('"')
        data[key] = value
    return data


def _insecure(value: object) -> bool:
    return not isinstance(value, str) or value.strip() in PLACEHOLDER_VALUES


def check_lavalink(env: Dict[str, str]) -> Tuple[List[str], List[str], List[str]]:
    """Mirror bot/src/configs/settings.py: LAVALINK_NODES wins when it is set.

    Returns (missing, insecure, errors). A node without its own password uses
    LAVALINK_PASSWORD, exactly as the bot does.
    """
    missing: List[str] = []
    insecure: List[str] = []
    errors: List[str] = []
    fallback_password = env.get("LAVALINK_PASSWORD", "")
    raw_nodes = env.get("LAVALINK_NODES", "").strip()
    if raw_nodes:
        try:
            nodes = json.loads(raw_nodes)
        except json.JSONDecodeError as exc:
            errors.append(f"LAVALINK_NODES is not valid JSON ({exc.msg}, line {exc.lineno} column {exc.colno})")
            return missing, insecure, errors
        if not isinstance(nodes, list) or not nodes:
            errors.append("LAVALINK_NODES must be a non-empty JSON list of node objects")
            return missing, insecure, errors
        for index, node in enumerate(nodes):
            if not isinstance(node, dict):
                errors.append(f"LAVALINK_NODES[{index}] is not an object")
                continue
            label = f"LAVALINK_NODES[{node.get('name') or index}]"
            if _insecure(node.get("host", env.get("LAVALINK_HOST", ""))):
                missing.append(f"{label}.host")
            password = node.get("password", fallback_password)
            if not password:
                missing.append(f"{label}.password")
            elif _insecure(password):
                insecure.append(f"{label}.password")
        return missing, insecure, errors

    for key in ("LAVALINK_HOST", "LAVALINK_PORT", "LAVALINK_PASSWORD"):
        value = env.get(key, "")
        if not value:
            missing.append(key)
        elif _insecure(value):
            insecure.append(key)
    return missing, insecure, errors


def check_bot_key(env: Dict[str, str]) -> List[str]:
    """The website gives the bot its settings only for a key nobody can guess (lib/settings/for-bot.ts)."""
    key = env.get("CONTROL_PANEL_API_KEY", "").strip()
    if key and (len(key) < SHORTEST_BOT_KEY or key in PUBLIC_BOT_KEYS):
        return [f"CONTROL_PANEL_API_KEY needs at least {SHORTEST_BOT_KEY} random characters, e.g. openssl rand -hex 32"]
    return []


def check_main_keys(env: Dict[str, str]) -> List[str]:
    """Keys that encrypt stored data. Never prints a value."""
    names = ("DATA_ENCRYPTION_KEY", "TWO_FACTOR_ENCRYPTION_KEY")
    return [
        f"{name} needs at least {SHORTEST_MAIN_KEY} characters, e.g. openssl rand -hex 32 (changing it: docs/settings.md)"
        for name in names
        if env.get(name, "").strip() and len(env[name].strip()) < SHORTEST_MAIN_KEY
    ]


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

    key_errors = check_bot_key(env) + check_main_keys(env)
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
