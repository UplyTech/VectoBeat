"""/mood, /radio, /playfile, /favorites, the quiz and karaoke."""

from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
from tests.session_world import song

from src.commands.discover_commands import DiscoverCommands
from src.commands.favorites_commands import FavoritesCommands
from src.services.own_files import is_sound
from src.services.radio_service import RadioService, Station, is_public
from src.utils.moods import MOODS
from tests.discover_kit import interaction, world


# ------------------------------------------------------------------ mood
@pytest.mark.asyncio
async def test_a_mood_adds_a_mix(world):
    world.bot.panel._starter_songs = AsyncMock(return_value=[song("A"), song("B")])
    cog = DiscoverCommands(world.bot)
    await cog.mood.callback(cog, interaction(world), "chill")
    assert world.bot.panel._starter_songs.await_args.args[1] == list(MOODS["chill"])
    assert {track.title for track in world.controls.add_songs.await_args.args[2]} == {"A", "B"}
    assert world.controls.add_songs.await_args.kwargs == {"several": True}


def test_moods_are_the_same_as_on_the_website():
    from pathlib import Path
    website = Path(__file__).resolve().parents[2] / "frontend" / "lib" / "welcome.ts"
    if not website.exists():
        pytest.skip("only in the whole repository")
    text = website.read_text("utf-8")
    assert all(f'"{search}"' in text for searches in MOODS.values() for search in searches)


# ------------------------------------------------------------------ radio
@pytest.mark.parametrize("url, public", [
    ("https://stream.test.fm/live", True), ("http://8.8.8.8/x", True), ("http://127.0.0.1:2333/", False), ("http://10.0.0.5/", False),
    ("http://redis:6379/", False), ("http://[::1]/", False), ("file:///etc/passwd", False), ("http://metadata.internal/", False), ("", False),
])
def test_only_public_addresses(url, public):
    assert is_public(url) is public


@pytest.mark.asyncio
async def test_stations_are_searched_once_and_checked():
    radio = RadioService()
    radio._ask = AsyncMock(return_value=[
        {"name": " Jazz  FM ", "url_resolved": "https://jazz.test/live", "country": "Germany"}, {"name": "Bad", "url": "http://localhost/"},
        {"name": "Jazz FM", "url_resolved": "https://other.test/"}])
    assert await radio.search("x") == []
    assert await radio.search("Jazz") == [Station("Jazz FM", "https://jazz.test/live", "Germany", "")]
    calls = radio._ask.await_count
    assert (await radio.find("jazz")).name == "Jazz FM"
    assert radio._ask.await_count == calls == 2


@pytest.mark.asyncio
async def test_radio_plays_the_station(world):
    world.bot.radio = SimpleNamespace(find=AsyncMock(return_value=Station("Jazz FM", "https://jazz.test/live", "Germany", "")))
    stream = song("Unknown title", duration=2 ** 63 - 1)
    stream.is_stream = True
    world.bot.lavalink.get_tracks = AsyncMock(return_value=SimpleNamespace(tracks=[stream]))
    cog = DiscoverCommands(world.bot)
    await cog.radio.callback(cog, interaction(world), "jazz")
    track = world.controls.add_songs.await_args.args[2][0]
    assert (track.title, track.author, track.duration) == ("Jazz FM", "Germany", 0)
    assert world.controls.add_songs.await_args.kwargs == {"own": True}
    world.bot.radio.find.side_effect = OSError
    inter = interaction(world)
    await cog.radio.callback(cog, inter, "jazz")
    assert "radio stations" in inter.followup.send.await_args.kwargs["view"].text


# ------------------------------------------------------------------ files
def attachment(name="mix_tape.mp3", url="https://cdn.discordapp.com/attachments/1/2/mix_tape.mp3?ex=1", size=1000):
    return SimpleNamespace(filename=name, url=url, size=size)


@pytest.mark.parametrize("entry, sound", [
    (attachment(), True), (attachment("a.FLAC"), True), (attachment("a.png"), False), (attachment(url="https://evil.test/a.mp3"), False),
    (attachment(url="http://cdn.discordapp.com/a.mp3"), False), (attachment(size=10 ** 9), False),
])
def test_only_sound_files_from_discord(entry, sound):
    assert is_sound(entry) is sound


@pytest.mark.asyncio
async def test_a_file_without_tags_is_called_like_the_file(world):
    track = song("Unknown title")
    track.author = "Unknown artist"
    world.bot.lavalink.get_tracks = AsyncMock(return_value=SimpleNamespace(tracks=[track]))
    cog = DiscoverCommands(world.bot)
    await cog.playfile.callback(cog, interaction(world), attachment())
    assert world.controls.add_songs.await_args.args[2][0].title == "mix tape"
    inter = interaction(world)
    await cog.playfile.callback(cog, inter, attachment("a.png"))
    assert "sound files" in inter.response.send_message.await_args.kwargs["view"].text
    assert world.controls.add_songs.await_count == 1


# ------------------------------------------------------------------ favourites
@pytest.mark.asyncio
async def test_favourites_commands(world):
    cog = FavoritesCommands(world.bot)
    inter = interaction(world)
    await cog.show.callback(cog, inter)
    assert "no favorites yet" in inter.response.send_message.await_args.kwargs["view"].text
    for title in ("One", "Two"):
        await world.bot.favorites.toggle(7, song(title))
    inter = interaction(world)
    await cog.show.callback(cog, inter)
    answer = inter.response.send_message.await_args.kwargs
    assert answer["ephemeral"] is True and "**Two**" in answer["view"].embed.description and answer["view"].embed.title == "Your favorites"
    await cog.play.callback(cog, interaction(world), None)
    assert [track.title for track in world.controls.add_songs.await_args.args[2]] == ["Two", "One"]
    [choice] = await cog.songs(interaction(world), "one")
    await cog.play.callback(cog, interaction(world), choice.value)
    assert [track.title for track in world.controls.add_songs.await_args.args[2]] == ["One"]
    await cog.remove.callback(cog, interaction(world), choice.value)
    assert await world.bot.favorites.count(7) == 1
    inter = interaction(world)
    await cog.clear.callback(cog, inter)
    assert await world.bot.favorites.count(7) == 1  # asks first
    await inter.response.send_message.await_args.kwargs["view"].yes.callback(interaction(world))
    assert await world.bot.favorites.count(7) == 0
