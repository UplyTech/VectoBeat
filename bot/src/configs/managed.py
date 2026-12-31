"""Settings from the Control Panel (docs/settings.md).

The bot asks the website for them before ``settings.py`` reads the environment, and puts them where the
.env would have put them. What is managed there is ignored in the .env. The answer is never logged.

If the website is away, the last answer counts. It is kept encrypted with a key made from
``CONTROL_PANEL_API_KEY``. Without one the bot tries for a while and then ends with a clear message, so that
Docker starts it again.
"""

from __future__ import annotations

import hashlib
import json
import logging
import os
import sys
import time
import urllib.error
import urllib.request
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Callable, Dict, List, MutableMapping, Optional
from urllib.parse import urlencode, urlparse

from nacl.exceptions import CryptoError
from nacl.secret import SecretBox

logger = logging.getLogger("VectoBeat.Settings")

STORE = Path(__file__).resolve().parents[2] / "data" / "settings.sealed"
WAIT_SECONDS = 90
# With a stored answer there is no reason to keep the music waiting.
WAIT_WITH_STORE_SECONDS = 15
PAUSE_SECONDS = 3
TIMEOUT_SECONDS = 8
LONGEST_ANSWER = 2_000_000


class Unreachable(Exception):
    """The website does not answer or is not ready yet. The text holds no values."""


class Refused(Exception):
    """The website does not accept the key."""


@dataclass
class Managed:
    """What the bot knows about its settings right now."""

    version: Optional[int] = None
    # The website has answered, but keeps to its own .env for now.
    pending: bool = False
    keys: List[str] = field(default_factory=list)


CURRENT = Managed()


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    """The key must not travel to another address."""

    def redirect_request(self, *_arguments: Any, **_options: Any) -> None:
        return None


# Without the proxies of the environment, the website is in our own network.
_opener = urllib.request.build_opener(_NoRedirect, urllib.request.ProxyHandler({}))


def fetch(base_url: str, api_key: str, *, version: Optional[int] = None, start: bool = False) -> Dict[str, Any]:
    """Ask the website once."""
    if urlparse(base_url).scheme not in ("http", "https"):
        raise Refused("CONTROL_PANEL_API_BASE_URL is no web address")
    question = {**({"version": version} if version is not None else {}), **({"start": 1} if start else {})}
    address = f"{base_url.rstrip('/')}/api/bot/settings" + (f"?{urlencode(question)}" if question else "")
    request = urllib.request.Request(address, headers={"Authorization": f"Bearer {api_key}", "Accept": "application/json"})
    try:
        with _opener.open(request, timeout=TIMEOUT_SECONDS) as response:
            answer = json.loads(response.read(LONGEST_ANSWER))
    except urllib.error.HTTPError as exc:
        if exc.code == 401:
            raise Refused("the website does not know CONTROL_PANEL_API_KEY. It has to be the same for bot and website") from None
        if exc.code == 403:
            raise Refused("CONTROL_PANEL_API_KEY is too short or publicly known. Use at least 16 random characters, e.g. openssl rand -hex 32") from None
        # 404: an older website is still running, it is replaced in a moment.
        raise Unreachable(f"status {exc.code}") from None
    except (OSError, ValueError) as exc:
        raise Unreachable(type(exc).__name__) from None
    if not _is_answer(answer):
        raise Unreachable("unexpected answer")
    return answer


def _is_answer(answer: Any) -> bool:
    if not isinstance(answer, dict) or not isinstance(answer.get("managed"), bool):
        return False
    if not answer["managed"] or answer.get("changed") is False:
        return True
    keys, values = answer.get("keys"), answer.get("values")
    return (isinstance(answer.get("version"), int) and isinstance(keys, list) and all(isinstance(key, str) for key in keys)
            and isinstance(values, dict) and all(key in keys and isinstance(value, str) for key, value in values.items()))


# ------------------------------------------------------------------ the last answer
def _box(api_key: str) -> SecretBox:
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


# ------------------------------------------------------------------ into the environment
def apply(answer: Dict[str, Any], env: MutableMapping[str, str]) -> None:
    """Replace every managed variable. One without a value goes, so that the standard counts."""
    for key in answer["keys"]:
        env.pop(key, None)
    env.update(answer["values"])
    CURRENT.version, CURRENT.keys, CURRENT.pending = answer["version"], list(answer["keys"]), False


def _is_bot() -> bool:
    """Only the running bot asks. Tests and small tools keep to their environment."""
    return getattr(getattr(sys.modules.get("__main__"), "__spec__", None), "name", None) == "src.main"


def load(
    env: MutableMapping[str, str],
    *,
    store: Path = STORE,
    ask: Callable[..., Dict[str, Any]] = fetch,
    sleep: Callable[[float], None] = time.sleep,
    clock: Callable[[], float] = time.monotonic,
) -> bool:
    """Fetch the settings before the bot starts. Returns False if the .env counts."""
    api_key = env.get("CONTROL_PANEL_API_KEY", "").strip()
    if not api_key or env.get("CONTROL_PANEL_API_ENABLED", "true").strip().lower() == "false":
        logger.warning("Without CONTROL_PANEL_API_KEY the settings of the Control Panel cannot be fetched. The .env counts.")
        return False
    base_url = env.get("CONTROL_PANEL_API_BASE_URL", "").strip() or "http://localhost:3050"
    last = kept(api_key, store)
    until = clock() + (WAIT_WITH_STORE_SECONDS if last else WAIT_SECONDS)
    told = False
    while True:
        try:
            answer = ask(base_url, api_key, start=True)
            break
        except Refused as exc:
            raise SystemExit(f"VectoBeat: no settings from the Control Panel, {exc}.") from None
        except Unreachable as exc:
            if clock() + PAUSE_SECONDS >= until:
                if last is None:
                    raise SystemExit(
                        f"VectoBeat: the website at {urlparse(base_url).hostname} gives no settings ({exc}), and none are stored from before."
                        " The bot ends and has to be started again once the website runs."
                    ) from None
                logger.warning("The website gives no settings (%s). The bot starts with the last ones it got.", exc)
                answer = last
                break
            if not told:
                logger.warning("The website gives no settings yet (%s). Trying again for a moment.", exc)
                told = True
            sleep(PAUSE_SECONDS)
    if not answer["managed"]:
        CURRENT.pending = True
        logger.info("The Control Panel does not manage the settings yet. The .env counts.")
        return False
    ignored = sorted(key for key in answer["keys"] if env.get(key, "").strip())
    apply(answer, env)
    if answer is not last:
        keep(answer, api_key, store)
    if ignored:
        logger.warning("Ignored in .env, the Control Panel counts: %s", ", ".join(ignored))
    if unreadable := answer.get("unreadable"):
        logger.error("The website cannot read these settings any more, their standard counts: %s", ", ".join(map(str, unreadable)))
    return True


def load_for_bot() -> None:
    if _is_bot():
        # The bot sets up its log later.
        logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
        load(os.environ)
