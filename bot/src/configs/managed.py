"""Settings from the Control Panel (docs/settings.md).

The bot asks the website for them before ``settings.py`` reads the environment, and puts them where the
.env would have put them. What is managed there is ignored in the .env. The answer is never logged.

If the website is away, the last answer counts. It is kept encrypted with a key made from
``CONTROL_PANEL_API_KEY``. Without one the bot tries for a while and then ends with a clear message, so that
Docker starts it again.
"""

from __future__ import annotations

import logging
import os
import sys
import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Callable, Dict, List, MutableMapping, Optional
from urllib.parse import urlparse

from src.configs.managed_fetch import Refused, Unreachable, fetch
from src.configs.managed_store import STORE, keep, kept, logger

WAIT_SECONDS = 90
# With a stored answer there is no reason to keep the music waiting.
WAIT_WITH_STORE_SECONDS = 15
PAUSE_SECONDS = 3

@dataclass
class Managed:
    """What the bot knows about its settings right now."""

    version: Optional[int] = None
    # The website has answered, but keeps to its own .env for now.
    pending: bool = False
    keys: List[str] = field(default_factory=list)

CURRENT = Managed()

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
