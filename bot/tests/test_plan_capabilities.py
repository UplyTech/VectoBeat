"""The bot must find plan-capabilities.json in the checkout and in the image."""

import json
from pathlib import Path

from src.utils import plan_capabilities


def test_checkout_resolves_repository_file():
    repo_file = Path(__file__).resolve().parents[2] / "plan-capabilities.json"
    assert plan_capabilities._resolve_plan_capabilities_path() == repo_file
    assert "free" in json.loads(repo_file.read_text(encoding="utf-8"))


def test_override_wins(monkeypatch, tmp_path):
    target = tmp_path / "plans.json"
    monkeypatch.setenv("PLAN_CAPABILITIES_PATH", str(target))
    assert plan_capabilities._resolve_plan_capabilities_path() == target
