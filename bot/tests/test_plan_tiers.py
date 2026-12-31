"""Four plans; retired plan ids keep working through their successor."""

import json
from pathlib import Path

from src.utils.plan_capabilities import normalize_tier


def test_plan_file_lists_the_four_plans():
    repo_file = Path(__file__).resolve().parents[2] / "plan-capabilities.json"
    assert list(json.loads(repo_file.read_text(encoding="utf-8"))) == ["free", "starter", "pro", "enterprise"]


def test_retired_plans_map_to_their_successor():
    assert normalize_tier("Growth") == "pro"
    assert normalize_tier(" scale ") == "enterprise"
    assert normalize_tier("starter") == "starter"
    assert normalize_tier(None) == "free"
    assert normalize_tier("") == "free"
