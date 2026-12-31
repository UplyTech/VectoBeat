"""What the bot sends to Sentry: the error and its place in the code, nothing about a person or a server."""

from __future__ import annotations

import gzip
import json
import logging
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer

import pytest

from src.utils.error_report import bare_event, start_error_reports, without_persons


def test_messages_lose_everything_personal():
    cleaned = without_persons("ada@example.org 203.0.113.9 <@123456789012345678> https://x.de/a?token=abc Bot MTA5.abc.def redis://:pw@redis:6379")
    for part in ("ada", "203.0", "1234567890", "token=abc", "MTA5", ":pw@"):
        assert part not in cleaned
    assert without_persons("Node lost after 3 tries at 12:30") == "Node lost after 3 tries at 12:30"


def test_only_a_short_list_is_taken_over():
    event = bare_event({
        "event_id": "1", "level": "error", "logger": "VectoBeat.Player", "server_name": "host", "user": {"id": "1"}, "extra": {"guild": "Lounge"}, "breadcrumbs": {"values": [{"message": "x"}]},
        "logentry": {"message": "Song %s failed", "params": ["Secret Song"], "formatted": "Song Secret Song failed"},
        "exception": {"values": [{"type": "ValueError", "value": "for ada@example.org", "stacktrace": {"frames": [{"filename": "src/a.py", "lineno": 3, "function": "f", "in_app": True, "vars": {"guild": "Lounge"}}]}}]},
    })
    text = json.dumps(event)
    assert "Secret Song" not in text and "Lounge" not in text and "host" not in text and "ada" not in text and "breadcrumbs" not in text
    assert event["logentry"] == {"message": "Song %s failed"}
    assert event["exception"]["values"][0]["stacktrace"]["frames"][0] == {"filename": "src/a.py", "lineno": 3, "function": "f", "in_app": True}


def test_nothing_starts_without_an_address(monkeypatch):
    monkeypatch.delenv("SENTRY_DSN", raising=False)
    assert start_error_reports() is False


def test_the_library_really_sends_only_that(monkeypatch):
    sentry_sdk = pytest.importorskip("sentry_sdk")
    bodies = []

    class Receiver(BaseHTTPRequestHandler):
        def do_POST(self):
            body = self.rfile.read(int(self.headers.get("Content-Length") or 0))
            bodies.append(gzip.decompress(body) if self.headers.get("Content-Encoding") == "gzip" else body)
            self.send_response(200)
            self.end_headers()
            self.wfile.write(b"{}")

        def log_message(self, *_args):
            pass

    server = HTTPServer(("127.0.0.1", 0), Receiver)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    monkeypatch.setenv("SENTRY_DSN", f"http://key@127.0.0.1:{server.server_port}/1")
    for name in ("HTTP_PROXY", "http_proxy", "HTTPS_PROXY", "https_proxy", "ALL_PROXY", "all_proxy"):
        monkeypatch.delenv(name, raising=False)
    try:
        assert start_error_reports("2.5") is True
        # Put together here, because the lines of the code around the error are sent, too.
        guild, song, mail = "yadirF"[::-1], "gnoS terceS"[::-1], "gro.elpmaxe@ada"[::-1]
        try:
            raise ValueError(f"nobody {mail}")
        except ValueError:
            logging.getLogger("VectoBeat.Test").exception("Song %s failed on %s", song, guild)
        sentry_sdk.flush(3)
        sent = b"\n".join(bodies).decode()
        event = next(json.loads(line) for line in sent.splitlines() if "exception" in line)
        assert event["logentry"] == {"message": "Song %s failed on %s"}
        assert event["exception"]["values"][0]["value"] == "nobody [mail]"
        assert event["exception"]["values"][0]["stacktrace"]["frames"][-1]["filename"].endswith("test_error_report.py")
        assert not set(event) - {"event_id", "level", "platform", "timestamp", "environment", "release", "logger", "logentry", "exception", "sdk", "type"}
        assert song not in sent and guild not in sent and mail not in sent
    finally:
        sentry_sdk.init()
        server.shutdown()
