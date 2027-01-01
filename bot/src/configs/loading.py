"""Reads ``.env`` and ``config.yml`` and the version of the bot."""

import json
import os
import re
from pathlib import Path
from typing import Dict

import yaml
from dotenv import find_dotenv, load_dotenv

BASE_DIR = Path(__file__).resolve().parents[2]
# Development first, then production, then the plain file.
ENV_FILES = (".env.local", ".env.production", ".env")


def load_env_files() -> None:
    """Load the first file that exists. What is already in the environment wins."""
    for name in ENV_FILES:
        path = BASE_DIR / name
        if path.exists():
            load_dotenv(path)
            return
    # Without a file, local development works with exported variables too.
    load_dotenv(find_dotenv(usecwd=True) or None)


def _expand_env_vars(content: str) -> str:
    """Expand environment variables of form ${VAR} or ${VAR:default}."""

    def replace(match):
        value = os.getenv(match.group(1))
        return value if value is not None else match.group(2) or ""

    return re.sub(r"\$\{(\w+)(?::([^}]*))?\}", replace, content)


def load_yaml(path: str) -> Dict:
    """Load a YAML config file, returning an empty dict if the file is blank."""
    raw_path = Path(path)
    candidates = [raw_path]
    if not raw_path.is_absolute():
        candidates.append(BASE_DIR / raw_path)
        # Common misconfig: CONFIG_PATH=./bot/config.yml while running from bot/
        if raw_path.parts and raw_path.parts[0] == "bot":
            candidates.append(BASE_DIR / Path(*raw_path.parts[1:]))
    resolved = next((entry for entry in candidates if entry.exists()), None)
    if resolved is None:
        raise FileNotFoundError(f"Config file not found; tried: {[str(entry) for entry in candidates]}")
    return yaml.safe_load(_expand_env_vars(resolved.read_text("utf-8"))) or {}


def read_version() -> str:
    """The version stands in package.json, for the bot and the website alike."""
    try:
        return json.loads((BASE_DIR / "package.json").read_text("utf-8")).get("version", "0.0.0")
    except (FileNotFoundError, json.JSONDecodeError):
        return "0.0.0"
