"""When this happens, then do that: the rules of a server, and the greeting of a person."""

import pytest

from src.services.panel_errors import PanelError
from tests.rules_kit import JOIN_MOOD, add, rules_world


# ---------------------------------------------------------------------- writing them down
@pytest.mark.asyncio
async def test_a_rule_keeps_only_what_belongs_to_it():
    service, *_ = rules_world()
    saved = await add(service, when="time", then="quieter", at="22:00", until="07:00", volume=300, mood="party", game="x")
    assert saved == {"id": saved["id"], "when": "time", "then": "quieter", "enabled": True, "at": "22:00", "until": "07:00", "volume": 100}
    board = await service.handle(1, "rules", {})
    assert board["rules"] == [saved] and board["seesGames"] is False
    await add(service, **{**saved, "enabled": False})
    assert [rule["enabled"] for rule in (await service.handle(1, "rules", {}))["rules"]] == [False]
    await service.handle(1, "rule-delete", {"id": saved["id"]})
    assert (await service.handle(1, "rules", {}))["rules"] == []


@pytest.mark.asyncio
@pytest.mark.parametrize("rule, code", [
    ({"when": "empty", "then": "greeting"}, "rule_incomplete"), ({"when": "rain", "then": "mood"}, "rule_incomplete"),
    ({"when": "time", "then": "mood", "mood": "party", "at": "25:00"}, "invalid_time"),
    ({"when": "time", "then": "quieter", "at": "22:00", "until": "22:00"}, "invalid_time"),
    ({"when": "join", "then": "mood", "mood": "sad"}, "invalid_mode"), ({"when": "empty", "then": "playlist"}, "invalid_name")])
async def test_an_impossible_rule_is_refused(rule, code):
    service, *_ = rules_world()
    with pytest.raises(PanelError, match=code):
        await add(service, **rule)


@pytest.mark.asyncio
async def test_twenty_rules_are_enough():
    service, *_ = rules_world()
    first = [await add(service, **JOIN_MOOD) for _ in range(20)][0]
    with pytest.raises(PanelError, match="rules_full"):
        await add(service, **JOIN_MOOD)
    await add(service, **{**first, "mood": "chill"})


@pytest.mark.asyncio
async def test_a_renamed_playlist_stays_in_the_rule():
    service, *_ = rules_world()
    await add(service, when="empty", then="playlist", playlist="Friday")
    await service.rules.playlist_renamed(1, "friday", "saturday")
    assert (await service.handle(1, "rules", {}))["rules"][0]["playlist"] == "saturday"
