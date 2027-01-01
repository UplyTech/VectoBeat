"""Greeting songs."""

import json
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import discord
import pytest
from lavalink.events import TrackEndEvent, TrackStartEvent
from lavalink.server import EndReason
from tests.trouble_kit import Server, track

from src.services import greeting_service
from src.services.volume_service import quieter
from src.utils.tracks import visible_song
from tests.rules_kit import rules_world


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
