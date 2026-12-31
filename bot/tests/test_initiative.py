"""What the bot does by itself: ask whether to play, get quieter with more people, suggest a mood by the time of day."""

from datetime import datetime
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest

from src.services.initiative_service import Initiative
from src.services.volume_service import by_people, quieter, share_for
from src.utils.moods import MOODS, mood_for
from src.views.offer_view import OfferButton
from tests.session_world import BOT, World


def party(tmp_path, people=(7, 8, 9), **stored):
    world = World(tmp_path, people=people, **{"askToPlay": True, **stored})
    world.player = None
    world.bot.profile_manager.get(1).music_channel_id = "21"
    world.bot.panel._look_up = AsyncMock(side_effect=lambda _guild, ids: {user: {"bot": user >= 90} for user in ids})
    return world, Initiative(world.bot)


@pytest.mark.asyncio
async def test_it_asks_once_an_evening_in_the_music_channel(tmp_path):
    world, initiative = party(tmp_path)
    assert await initiative.somebody_joined(world.guild, world.voice)
    assert "3 people" in world.music.text() and "<#10>" in world.music.text()
    assert len(world.music.buttons()) == 5
    assert not await initiative.somebody_joined(world.guild, world.voice)
    assert len(world.music.messages) == 1


@pytest.mark.asyncio
@pytest.mark.parametrize("people, stored", [((7, 8), {}), ((7, 8, 95), {}), ((7, 8, 9), {"askToPlay": False})])
async def test_it_does_not_ask(tmp_path, people, stored):
    world, initiative = party(tmp_path, people, **stored)
    assert not await initiative.somebody_joined(world.guild, world.voice)
    assert not world.music.messages


@pytest.mark.asyncio
async def test_it_does_not_ask_while_it_is_there_or_without_a_music_channel(tmp_path):
    world, initiative = party(tmp_path)
    world.player = SimpleNamespace(is_connected=True)
    assert not await initiative.somebody_joined(world.guild, world.voice)
    world, initiative = party(tmp_path)
    world.bot.profile_manager.get(1).music_channel_id = ""
    assert not await initiative.somebody_joined(world.guild, world.voice)


@pytest.mark.asyncio
@pytest.mark.parametrize("choice, inside, plays", [("party", True, True), ("later", True, False), ("party", False, False)])
async def test_the_buttons(choice, inside, plays):
    cog = SimpleNamespace(mood=SimpleNamespace(callback=AsyncMock()))
    inter = SimpleNamespace(
        user=SimpleNamespace(voice=SimpleNamespace(channel=object()) if inside else None), locale="en-US", guild_locale="en-US", guild=None,
        client=SimpleNamespace(get_cog=lambda _name: cog), message=SimpleNamespace(delete=AsyncMock()),
        response=SimpleNamespace(defer=AsyncMock(), send_message=AsyncMock()))
    await OfferButton(choice, "en").callback(inter)
    assert cog.mood.callback.await_count == plays
    assert inter.message.delete.await_count == inside  # the question stays for the others


@pytest.mark.parametrize("moment, mood", [
    ("2026-12-25 21:00", "party"), ("2026-12-26 02:00", "party"), ("2026-12-28 10:00", "focus"),
    ("2026-12-28 19:00", "gaming"), ("2026-12-28 23:30", "chill"), ("2026-12-27 10:00", "chill")])
def test_the_mood_suits_the_time(moment, mood):
    assert mood_for(datetime.fromisoformat(moment)) == mood and mood in MOODS


@pytest.mark.parametrize("people, share", [(0, 100), (3, 100), (4, 80), (7, 65), (30, 50)])
def test_more_people_means_quieter(people, share):
    assert share_for(people) == share


@pytest.mark.asyncio
async def test_the_volume_follows_the_people_and_comes_back(tmp_path):
    world = World(tmp_path, people=range(7, 12), quietByPeople=True)
    assert await by_people(world.bot, world.guild, world.player) and world.player.volume == 80
    world.voice.voice_states = {7: object(), BOT: object()}
    await by_people(world.bot, world.guild, world.player)
    assert world.player.volume == 100


@pytest.mark.asyncio
async def test_the_volume_stays_without_the_setting_and_after_a_hand_on_it(tmp_path):
    world = World(tmp_path, people=range(7, 12))
    assert not await by_people(world.bot, world.guild, world.player)
    world.configure(quietByPeople=True)
    await by_people(world.bot, world.guild, world.player)
    await world.player.set_volume(95)
    await by_people(world.bot, world.guild, world.player)
    assert world.player.volume == 95


@pytest.mark.asyncio
async def test_night_and_people_add_up(tmp_path):
    player = World(tmp_path).player
    await quieter(player, "night", 60)
    await quieter(player, "share", 50)
    assert player.volume == 50
    await quieter(player, "share", 80)
    assert player.volume == 60
    await quieter(player, "night", None)
    await quieter(player, "share", None)
    assert player.volume == 100 and player.fetch("auto_volume") is None
