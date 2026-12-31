"""Reports errors of the bot to Sentry, only with SENTRY_DSN (docs/errors.md).

What leaves the bot is the error, its place in the code and the text of the log line without its
values. No user, no server, no song.
"""

from __future__ import annotations

import logging
import os
import re
from typing import Any, Dict, List, Optional, Pattern, Tuple

logger = logging.getLogger("VectoBeat.ErrorReport")

FRAME_FIELDS = ("filename", "module", "function", "lineno", "in_app", "pre_context", "context_line", "post_context")
_RULES: List[Tuple[Pattern[str], str]] = [
    (re.compile(r"\b([a-z][a-z\d+.-]*://)[^\s/@]*@", re.I), r"\1"),
    (re.compile(r"[^\s@<>\"'()]+@[^\s@<>\"'()]+\.[a-z]{2,}", re.I), "[mail]"),
    (re.compile(r"\b(Bearer|Bot|Basic)\s+\S*\d\S*"), r"\1 [key]"),
    (re.compile(r"\?[^\s\"')]+"), ""),
    (re.compile(r"\b\d{1,3}(?:\.\d{1,3}){3}\b"), "[ip]"),
    (re.compile(r"\b\d{15,21}\b"), "[id]"),
    (re.compile(r"\b(?=[\w-]*\d)[\w-]{24,}(?:\.[\w-]+)*\b"), "[key]"),
]


def without_persons(text: Any) -> str:
    """Return a message without anything that points to a person or opens a door."""
    cleaned = str(text or "")
    for rule, instead in _RULES:
        cleaned = rule.sub(instead, cleaned)
    return cleaned[:2000]


def bare_event(event: Dict[str, Any], _hint: Any = None) -> Dict[str, Any]:
    """Take over a short list. What the library adds one day stays here."""
    bare: Dict[str, Any] = {name: event[name] for name in ("event_id", "level", "platform", "timestamp", "environment", "release", "logger") if name in event}
    if template := (event.get("logentry") or {}).get("message"):
        bare["logentry"] = {"message": without_persons(template)}
    values = (event.get("exception") or {}).get("values") or []
    if values:
        bare["exception"] = {
            "values": [
                {
                    "type": value.get("type"),
                    "value": without_persons(value.get("value")),
                    "stacktrace": {"frames": [{name: frame[name] for name in FRAME_FIELDS if name in frame} for frame in (value.get("stacktrace") or {}).get("frames") or []]},
                }
                for value in values
            ]
        }
    return bare


def start_error_reports(version: Optional[str] = None) -> bool:
    """Send logged errors to Sentry. Without SENTRY_DSN nothing is loaded and nothing is sent."""
    dsn = (os.getenv("SENTRY_DSN_BOT") or os.getenv("SENTRY_DSN") or "").strip()
    if not dsn:
        return False
    try:
        import sentry_sdk
        from sentry_sdk.integrations.logging import LoggingIntegration
    except ImportError:
        logger.warning("SENTRY_DSN is set, but sentry-sdk is not installed.")
        return False
    off: Any = {"mode": "off"}
    sentry_sdk.init(
        dsn=dsn,
        environment=os.getenv("SENTRY_ENVIRONMENT") or "production",
        release=f"bot@{version}" if version else None,
        # Every error of the bot ends in its log. Nothing else is watched.
        default_integrations=False,
        auto_enabling_integrations=False,
        integrations=[LoggingIntegration(level=None, event_level=logging.ERROR, breadcrumb_level=None)],
        max_breadcrumbs=0,
        auto_session_tracking=False,
        send_client_reports=False,
        data_collection={
            "user_info": False, "cookies": off, "http_headers": {"request": off}, "http_bodies": [], "url_query_params": off,
            "database_query_data": False, "queues": False, "stack_frame_variables": False,
        },
        before_send=bare_event,
    )
    return True
