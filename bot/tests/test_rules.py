"""When this happens, then do that: the rules of a server, and the greeting of a person."""

import json
from datetime import datetime, timezone
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import discord
import pytest
from lavalink.events import TrackEndEvent, TrackStartEvent
from lavalink.server import EndReason

from src.services import greeting_service
from src.services.panel_errors import PanelError
from src.services.volume_service import quieter
from src.utils.tracks import visible_song
from tests.panel_world import song, world
from tests.test_trouble import Server, track

JOIN_MOOD = {"when": "join", "then": "mood", "mood": "party"}


def rules_world(**more):
    service, bot, player = world(**more)
    bot.guilds[0].voice_channels = [SimpleNamespace(id=11, name="Living room", members=[], voice_states={7: object()})]
    player.greeting, player.starting = False, False
    service._starter_songs = AsyncMock(return_value=[song("Mix")])
    bot.panel = service
    bot.server_settings.tier = AsyncMock(return_value="starter")
    return service, bot, player, bot.guilds[0]


async def add(service, **rule):
    return await service.handle(1, "rule-save", rule)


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


# ---------------------------------------------------------------------- the greeting
@pytest.fixture
def at_once(monkeypatch):
    monkeypatch.setattr(greeting_service, "SETTLE_SECONDS", 0)


class Party(Server):
    def __init__(self, tmp_path):
        super().__init__(tmp_path)
        self.greetings = greeting_service.Greetings(self.bot)
        self.hooks = AsyncMock()
        del self.player.client._dispatch_event
        self.player.client.add_event_hook(self.hook, event=TrackStartEvent)
        self.heard = []

    async def hook(self, event):
        self.heard.append(event.track.title)

    async def end(self, reason=EndReason.FINISHED):
        await self.player.handle_event(TrackEndEvent(self.player, self.confirm(), reason))
        return self.confirm()

    def sent(self):
        return self.player.node.update_player.await_args.kwargs


@pytest.mark.asyncio
async def test_at_most_five_seconds_and_then_the_song_goes_on(tmp_path, at_once):
    party = Party(tmp_path)
    await party.greetings.set(7, track("Fanfare"), start=30, seconds=60)
    party.player._last_position, before = 90_000, party.player.current
    assert await party.greetings.greet(party.guild, party.voice, 7)
    assert (party.sent()["position"], party.sent()["end_time"]) == (30_000, 35_000)
    assert party.confirm().title == "Fanfare" and visible_song(party.player) is before
    assert await party.end() is before
    assert party.sent()["position"] >= 90_000 and before.extra["continues"]
    assert [entry.title for entry in party.player.queue] == ["Next"]


@pytest.mark.asyncio
async def test_nobody_hears_the_same_greeting_twice_in_a_row(tmp_path, at_once):
    party = Party(tmp_path)
    await party.greetings.set(7, track("Fanfare"))
    assert await party.greetings.greet(party.guild, party.voice, 7)
    party.confirm()
    await party.end()
    assert not await party.greetings.greet(party.guild, party.voice, 7)
    assert not await party.greetings.greet(party.guild, party.voice, 8)  # has chosen no song


@pytest.mark.asyncio
async def test_skipping_a_greeting_brings_the_song_back(tmp_path, at_once):
    party = Party(tmp_path)
    await party.greetings.set(7, track("Fanfare"))
    before = party.player.current
    await party.greetings.greet(party.guild, party.voice, 7)
    party.confirm()
    await party.player.skip()
    assert party.confirm() is before


@pytest.mark.asyncio
async def test_a_greeting_is_no_song_for_anybody_else(tmp_path):
    party = Party(tmp_path)
    fanfare = track("Fanfare")
    fanfare.extra["greeting"] = True
    party.player.client._dispatch_event(TrackStartEvent(party.player, fanfare))
    party.player.client._dispatch_event(TrackStartEvent(party.player, track("Song")))
    import asyncio
    await asyncio.sleep(0.01)
    assert party.heard == ["Song"]


@pytest.mark.asyncio
async def test_without_music_nothing_follows(tmp_path, at_once):
    party = Party(tmp_path)
    await party.greetings.set(7, track("Fanfare"))
    party.player.current, party.player.queue = None, []
    await party.greetings.greet(party.guild, party.voice, 7)
    assert await party.end() is None


def test_the_event_reads_only_games():
    from src.events.rule_events import RuleEvents
    assert RuleEvents.on_raw_presence_update.__cog_listener__
    bot = MagicMock()
    bot.panel.rules.game = AsyncMock()
    kinds = [SimpleNamespace(type=discord.ActivityType.listening, name="Spotify"), SimpleNamespace(type=discord.ActivityType.playing, name="Chess")]
    import asyncio
    asyncio.run(RuleEvents(bot).on_raw_presence_update(SimpleNamespace(guild="g", user_id=7, activities=kinds)))
    bot.panel.rules.game.assert_awaited_once_with("g", 7, ["Chess"])


@pytest.mark.asyncio
async def test_night_and_a_rule_add_up():
    _service, _bot, player, _guild = rules_world()
    await quieter(player, "night", 50)
    await quieter(player, "rule:a", 30)
    assert player.volume == 30
    await quieter(player, "rule:a", None)
    assert player.volume == 50 and json.dumps(player.fetch("auto_volume"))
