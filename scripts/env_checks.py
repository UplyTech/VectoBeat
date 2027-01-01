"""Single checks of the values in .env."""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Dict, List, Tuple
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
ENV_PATH = ROOT / ".env"
EXAMPLE_PATH = ROOT / ".env.example"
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


def check_licence(env: Dict[str, str]) -> List[str]:
    """Without a licence a public website would go into local mode and lock everybody out (docs/licence.md)."""
    host = (urlsplit(env.get("NEXT_PUBLIC_URL", "").strip()).hostname or "").lower()
    if "." not in host or host.endswith((".local", ".localhost", ".lan", ".internal")) or re.fullmatch(r"(?:127|10)\.[\d.]+|192\.168\.[\d.]+", host):
        return []
    errors = []
    if not env.get("VECTOBEAT_LICENSE_KEY", "").strip():
        errors.append(f"VECTOBEAT_LICENSE_KEY is empty, but {host} is a public address (docs/licence.md)")
    built_in = (ROOT / "bot" / "src" / "licensing" / "keys.py").read_text(encoding="utf-8")
    if re.search(r"^BUILT_IN[^=]*= \{\}$", built_in, re.M) and not re.match(r"[\w-]+:[\w-]{43}=?(?:,|$)", env.get("LICENSE_PUBLIC_KEYS", "").strip()):
        errors.append("LICENSE_PUBLIC_KEYS is missing or incomplete: number:key, and the key has 43 characters. Without it no licence can be checked (docs/licence.md)")
    return errors


def check_main_keys(env: Dict[str, str]) -> List[str]:
    """Keys that encrypt stored data. Never prints a value."""
    names = ("DATA_ENCRYPTION_KEY", "TWO_FACTOR_ENCRYPTION_KEY")
    return [
        f"{name} needs at least {SHORTEST_MAIN_KEY} characters, e.g. openssl rand -hex 32 (changing it: docs/settings.md)"
        for name in names
        if env.get(name, "").strip() and len(env[name].strip()) < SHORTEST_MAIN_KEY
    ]
