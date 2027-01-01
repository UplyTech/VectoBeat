"""Carrying out the automatic rules."""

from datetime import datetime, timezone

import pytest
from tests.panel_world import song

from tests.rules_kit import JOIN_MOOD, add, rules_world


# ---------------------------------------------------------------------- carrying them out
@pytest.mark.asyncio
async def test_music_for_whoever_comes_but_not_into_music_and_not_again_at_once():
    service, bot, player, guild = rules_world()
    await add(service, **JOIN_MOOD)
    player.current = song("Something")
    await service.rules.joined(guild, guild.voice_channels[0], 7)
    assert not player.queue
    player.current = None
    await service.rules.joined(guild, guild.voice_channels[0], 7)
    await service.rules.joined(guild, guild.voice_channels[0], 8)
    assert [entry.title for entry in player.queue] == ["Mix"]


@pytest.mark.asyncio
async def test_the_empty_queue_goes_on_with_a_rule():
    service, bot, player, guild = rules_world()
    assert not await service.rules.queue_ended(player)
    rule = await add(service, when="empty", then="mood", mood="chill")
    assert await service.rules.queue_ended(player) and len(player.queue) == 1
    await add(service, **{**rule, "enabled": False})
    assert not await service.rules.queue_ended(player)


@pytest.mark.asyncio
async def test_on_free_rules_stay_stored_and_rest():
    service, bot, player, _guild = rules_world()
    await add(service, when="empty", then="mood", mood="chill")
    bot.server_settings.tier.return_value = "free"
    assert not await service.rules.queue_ended(player)
    assert len((await service.handle(1, "rules", {}))["rules"]) == 1


@pytest.mark.asyncio
async def test_a_failure_leaves_the_queue_to_autoplay():
    service, bot, player, guild = rules_world()
    await add(service, when="empty", then="playlist", playlist="gone")
    assert not await service.rules.queue_ended(player)


@pytest.mark.asyncio
async def test_quieter_from_ten_to_seven():
    service, bot, player, guild = rules_world()
    await service.handle(1, "schedule-options", {"timezone": "Europe/Berlin"})
    await add(service, when="time", then="quieter", at="22:00", until="07:00", volume=40)
    for hour, volume in ((20, 80), (21, 40), (3, 40), (7, 80)):  # UTC, Berlin is one hour ahead
        await service.rules.run(guild, datetime(2026, 12, 30, hour, 0, tzinfo=timezone.utc))
        assert player.volume == volume


@pytest.mark.asyncio
async def test_a_deleted_rule_gives_the_volume_back():
    service, bot, player, guild = rules_world()
    rule = await add(service, when="time", then="quieter", at="00:00", until="23:59", volume=40)
    await service.rules.run(guild, datetime(2026, 12, 30, 12, tzinfo=timezone.utc))
    assert player.volume == 40
    await service.handle(1, "rule-delete", {"id": rule["id"]})
    assert player.volume == 80


@pytest.mark.asyncio
async def test_a_mood_at_a_time_comes_once_and_only_to_a_bot_that_is_there():
    service, bot, player, guild = rules_world()
    await service.handle(1, "schedule-options", {"timezone": "UTC"})
    await add(service, when="time", then="mood", mood="chill", at="22:00")
    late = datetime(2026, 12, 30, 22, 0, 30, tzinfo=timezone.utc)
    player.is_connected = False
    await service.rules.run(guild, late)
    assert not player.queue
    player.is_connected = True
    for minute in (0, 1, 5):
        await service.rules.run(guild, late.replace(minute=minute))
    assert len(player.queue) == 1


# ---------------------------------------------------------------------- games
@pytest.mark.asyncio
async def test_a_game_counts_only_with_the_consent_of_the_person():
    service, bot, player, guild = rules_world()
    await add(service, when="game", then="mood", mood="gaming", game="mine")
    await service.rules.game(guild, 7, ["Minecraft"])
    assert not player.queue
    assert (await service.handle(0, "me-auto-set", {"actorId": "7", "games": True}))["games"] is True
    await service.rules.game(guild, 7, ["Chess"])
    assert not player.queue
    await service.rules.game(guild, 7, ["Minecraft"])
    assert len(player.queue) == 1


@pytest.mark.asyncio
async def test_quieter_as_long_as_somebody_plays():
    service, bot, player, guild = rules_world()
    await add(service, when="game", then="quieter", volume=30)
    await service.handle(0, "me-auto-set", {"actorId": "7", "games": True})
    await service.rules.game(guild, 7, ["Chess"])
    assert player.volume == 30
    await service.rules.game(guild, 7, [])
    assert player.volume == 80


@pytest.mark.asyncio
async def test_deleting_the_own_data_removes_greeting_and_consent():
    service, bot, _player, _guild = rules_world()
    await service.handle(0, "me-auto-set", {"actorId": "7", "games": True})
    await service.rules.greetings.set(7, song("Mine"))
    await service.handle(0, "me-stats-delete", {"actorId": "7"})
    assert await service.handle(0, "me-auto", {"actorId": "7"}) == {"greeting": None, "games": False, "seesGames": False}
