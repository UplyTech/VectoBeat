"""Keeps the last settings in an encrypted file."""

from __future__ import annotations

import hashlib
import json
import logging
import os
from pathlib import Path
from typing import Any, Dict, Optional

from nacl.exceptions import CryptoError
from nacl.secret import SecretBox

from src.configs.managed_fetch import _is_answer

logger = logging.getLogger("VectoBeat.Settings")
STORE = Path(__file__).resolve().parents[2] / "data" / "settings.sealed"

# ------------------------------------------------------------------ the last answer
def _box(api_key: str) -> SecretBox:
    # The key is made by chance and long (scripts/env_checks.py), nobody can find it by trying words.
    # codeql[py/weak-sensitive-data-hashing]
    return SecretBox(hashlib.blake2b(api_key.encode("utf-8"), digest_size=SecretBox.KEY_SIZE, person=b"vb-settings-v1").digest())


def keep(answer: Dict[str, Any], api_key: str, store: Path = STORE) -> None:
    """Store the answer encrypted, for a start without the website."""
    try:
        store.parent.mkdir(parents=True, exist_ok=True)
        fresh = store.with_suffix(".new")
        with os.fdopen(os.open(fresh, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), "wb") as handle:
            handle.write(_box(api_key).encrypt(json.dumps(answer).encode("utf-8")))
        fresh.replace(store)
    except OSError as exc:
        logger.warning("The settings could not be kept for a start without the website: %s", type(exc).__name__)


def kept(api_key: str, store: Path = STORE) -> Optional[Dict[str, Any]]:
    try:
        answer = json.loads(_box(api_key).decrypt(store.read_bytes()))
    except (OSError, CryptoError, ValueError):
        return None
    return answer if _is_answer(answer) and answer["managed"] and "values" in answer else None
