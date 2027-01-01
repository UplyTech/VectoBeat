"""Asks the website for the settings from the team area."""

from __future__ import annotations

import json
import urllib.error
import urllib.request
from typing import Any, Dict, Optional
from urllib.parse import urlencode, urlparse

TIMEOUT_SECONDS = 8
LONGEST_ANSWER = 2_000_000

class Unreachable(Exception):
    """The website does not answer or is not ready yet. The text holds no values."""


class Refused(Exception):
    """The website does not accept the key."""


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
