"""Favourite songs, and what else belongs to a session."""

import asyncio
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
from tests.session_world import BOT, http_error, song

from src.services.favorites_service import LIMIT
from tests.session_kit import play, world


# ------------------------------------------------------------------ favourites
@pytest.mark.asyncio
async def test_favourites_belong_to_the_person(world):
    favorites = world.bot.favorites
    assert await favorites.toggle(7, song("One")) == "added"
    assert await favorites.toggle(7, song("Two")) == "added"
    assert [entry["info"]["title"] for entry in await favorites.all(7)] == ["Two", "One"]
    assert await favorites.toggle(7, song("One")) == "removed"
    assert await favorites.count(7) == 1 and await favorites.count(8) == 0
    assert (await favorites.tracks(7))[0].title == "Two"
    await favorites.clear(7)
    assert await world.redis.exists("favorites:7") == 0


@pytest.mark.asyncio
async def test_there_is_a_limit(world):
    await world.redis.hset("favorites:7", mapping={str(number): "{}" for number in range(LIMIT)})
    assert await world.bot.favorites.toggle(7, song("One")) == "full"
    assert LIMIT == 500


@pytest.mark.asyncio
async def test_a_dead_message_channel_stops_nothing(world):
    world.text.fail = {"layout": http_error(), "embed": http_error(), "text": http_error()}
    await play(world, *"ABCDE")
    await world.session.over(world.player)
    await asyncio.sleep(0)
    assert world.text.messages == {}


@pytest.mark.asyncio
async def test_deleting_everything_includes_the_favourites(world):
    from src.commands.privacy_commands import PrivacyCommands
    from src.services.listening_stats_service import ListeningStats

    panel = SimpleNamespace(bot=world.bot, _redis=world.redis, _user_id=int)
    stats = ListeningStats(panel)
    panel.handle = lambda _guild, action, data: stats.personal[action](data)
    world.bot.panel = panel
    await world.bot.favorites.toggle(7, song("One"))
    await world.bot.favorites.toggle(8, song("Two"))
    for action, expected in (("show", "`/favorites clear`"), ("delete", "favorites are gone")):
        inter = SimpleNamespace(client=world.bot, guild=world.guild, user=SimpleNamespace(id=7), locale="en-US", guild_locale="en-US",
                                response=SimpleNamespace(defer=AsyncMock()), followup=SimpleNamespace(send=AsyncMock()))
        await PrivacyCommands(world.bot).answer(inter, action)
        embed = inter.followup.send.await_args.kwargs["view"].embed
        assert expected in f"{embed.description}{[field.value for field in embed.fields]}"
    assert await world.bot.favorites.count(7) == 0 and await world.bot.favorites.count(8) == 1


@pytest.mark.asyncio
async def test_kicked_out_of_the_voice_channel_the_player_goes(world):
    await play(world, "One")
    await world.session.gone(1)
    assert world.text.messages == {}


@pytest.mark.asyncio
async def test_events_of_discord_and_lavalink_reach_the_session(world, monkeypatch):
    from src.events import player_events

    monkeypatch.setattr(player_events, "QUEUE_END_SECONDS", 0)
    cog = player_events.PlayerEvents(world.bot)
    here, elsewhere = SimpleNamespace(channel=world.voice), SimpleNamespace(channel=None)
    guest = SimpleNamespace(id=7, bot=False, guild=world.guild)
    world.voice.voice_states = {BOT: object()}
    await cog.on_voice_state_update(guest, here, elsewhere)
    assert world.player.paused
    world.voice.voice_states[7] = object()
    await cog.on_voice_state_update(guest, elsewhere, here)
    assert not world.player.paused
    world.guild.query_members.assert_not_awaited()  # Discord has said that it is no bot
    await cog.on_track_start(SimpleNamespace(player=world.player, track=world.player.current))
    assert len(world.text.messages) == 1
    await cog.on_queue_end(SimpleNamespace(player=world.player))  # autoplay was faster
    assert len(world.text.messages) == 1
    await cog.on_voice_state_update(SimpleNamespace(id=BOT, bot=True, guild=world.guild), here, elsewhere)
    assert world.text.messages == {}


@pytest.mark.asyncio
async def test_a_vote_needs_the_share_the_server_has_chosen(tmp_path):
    from tests.test_who_may import Music

    server = Music(tmp_path, 1, 2, 3, 4, voteSkipPercent=25, skipMode="vote")
    server.cog = server.controls
    server.player.skip = AsyncMock()
    assert "1 more vote is needed." in (await server.vote(1))["view"].embed.description
    await server.vote(2)
    server.player.skip.assert_awaited_once()


@pytest.mark.asyncio
async def test_play_obeys_the_filters_and_turns(tmp_path):
    from tests.test_who_may import Music, song as wish

    server = Music(tmp_path, 1, found=[wish("Baby Shark"), wish("Other")], blockedSongs="baby shark", takeTurns=True,
                   queue=[wish("a1", requester=5), wish("a2", requester=5)])
    await server.play(1)
    assert server.titles == ["a1", "Other", "a2"]
    server = Music(tmp_path, 1, found=[wish("Baby Shark")], blockedSongs="baby shark")
    assert (await server.play(1))["text"] == "This song is on the block list of this server."
