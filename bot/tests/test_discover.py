"""/mood, /radio, /playfile, /favorites, the quiz and karaoke."""

import asyncio
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import pytest

from src.commands.discover_commands import DiscoverCommands
from src.commands.favorites_commands import FavoritesCommands
from src.commands.quiz_commands import QuizCommands
from src.services import karaoke_service, quiz_service
from src.services.own_files import is_sound
from src.services.radio_service import RadioService, Station, is_public
from src.utils.moods import MOODS
from tests.session_world import World, song


@pytest.fixture
def world(tmp_path):
    world = World(tmp_path)
    world.controls = SimpleNamespace(
        _throttle_command=AsyncMock(return_value=True), come_along=AsyncMock(return_value=world.player),
        add_songs=AsyncMock(return_value=1), _require_dj=MagicMock(return_value=None))
    world.bot.get_cog = {"MusicControls": world.controls}.get
    return world


def interaction(world, user=7):
    done = []

    async def answer(*_args, **_kwargs):
        done.append(True)

    return SimpleNamespace(
        client=world.bot, guild=world.guild, user=SimpleNamespace(id=user), locale="en-US", guild_locale="en-US", channel=world.text,
        response=SimpleNamespace(send_message=AsyncMock(side_effect=answer), defer=AsyncMock(side_effect=answer), is_done=lambda: bool(done), edit_message=AsyncMock()),
        followup=SimpleNamespace(send=AsyncMock(return_value=None)))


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


# ------------------------------------------------------------------ quiz
@pytest.fixture
def quiz(world, monkeypatch):
    monkeypatch.setattr(quiz_service, "ANSWER_SECONDS", 0.05)
    monkeypatch.setattr(quiz_service, "REVEAL_SECONDS", 0)
    world.player.play = AsyncMock(side_effect=lambda track, **_: setattr(world.player, "current", track))
    return world


@pytest.mark.asyncio
async def test_a_quiz_counts_points_and_puts_the_music_back(quiz):
    world, before = quiz, quiz.player.current
    queue = list(world.player.queue)
    game = quiz_service.Quiz(world.bot, world.player, world.text, [song(name) for name in "ABCDEF"], rounds=2, lang="en")

    async def guess():
        for _round in range(2):
            while game.answer_id is None:
                await asyncio.sleep(0)
            world.answer = game.choices.index(game.song.title)
            assert game.song.title not in str(world.text.messages[max(world.text.messages)]["view"].embed.description)
            assert await game.guess(7, world.answer) == "counted"
            assert await game.guess(7, world.answer) == "again"
            assert await game.guess(8, world.answer) == "counted"
            assert await game.guess(9, (world.answer + 1) % 4) == "counted"
            current = game.answer_id
            while game.answer_id == current:
                await asyncio.sleep(0.005)

    await asyncio.gather(game.run(), guess())
    text = world.text.text()
    assert game.points == {7: 4, 8: 2}  # the first right answer counts twice
    assert text.index("<@7>") < text.index("<@8>") and "<@9>" not in text
    assert world.player.current is before and world.player.queue == queue
    assert world.player.play.await_args.kwargs == {"start_time": 50_000}
    assert world.player.fetch("quiz") is None


@pytest.mark.asyncio
async def test_songs_added_meanwhile_wait_until_after_the_quiz(quiz):
    world = quiz
    game = quiz_service.Quiz(world.bot, world.player, world.text, [song(name) for name in "ABCD"], rounds=1, lang="en")
    task = asyncio.create_task(game.run())
    await asyncio.sleep(0.01)
    assert world.player.fetch("quiz") is game and world.player.queue == []
    world.player.queue.append(song("Wish"))
    await task
    assert [track.title for track in world.player.queue] == ["Two", "Three", "Four", "Five", "Wish"]


@pytest.mark.asyncio
async def test_stop_ends_a_quiz_without_music(quiz):
    world = quiz
    game = quiz_service.Quiz(world.bot, world.player, world.text, [song(name) for name in "ABCDEF"], rounds=5, lang="en")
    task = asyncio.create_task(game.run())
    await asyncio.sleep(0.01)
    game.end(restore=False)
    world.player.queue.clear()
    await asyncio.wait_for(task, 1)
    assert world.player.queue == [] and world.player.fetch("quiz") is None


@pytest.mark.asyncio
async def test_a_quiz_needs_songs_and_only_runs_once(quiz):
    world = quiz
    cog = QuizCommands(world.bot)
    world.bot.panel._starter_songs = AsyncMock(return_value=[song("A"), song("A"), song("B")])
    inter = interaction(world)
    await cog.start.callback(cog, inter, "party", None, 3)
    assert "not enough" in inter.followup.send.await_args.kwargs["view"].text.lower()
    world.player.store("quiz", object())
    inter = interaction(world)
    await cog.start.callback(cog, inter, "party", None, 3)
    assert "already" in inter.response.send_message.await_args.kwargs["view"].text


@pytest.mark.parametrize("title, short", [("Song (Official Video)", "Song"), ("Song [HD] ft. X", "Song ft. X"), ("(Intro)", "(Intro)")])
def test_quiz_titles_are_tidied(title, short):
    assert quiz_service.tidy_title(title) == short


# ------------------------------------------------------------------ karaoke
LINES = {"lines": [{"timestamp": 1000 * at, "text": text} for at, text in ((1, "One"), (4, "Two"), (8, "Three"), (12, "Four"), (16, "Five"))], "provider_url": "https://lrclib.net/songs/1"}


def test_karaoke_shows_the_line_that_is_sung():
    text = karaoke_service.lines_text(LINES["lines"], 4100, "en")
    assert text.splitlines()[:4] == ["-# One", "## Two", "Three", "Four"]
    assert karaoke_service.lines_text(LINES["lines"], 0, "en").startswith("## 🎵")
    assert karaoke_service.wait_until_next(LINES["lines"], 4100) == pytest.approx(3.4, abs=0.6)
    assert karaoke_service.wait_until_next(LINES["lines"], 2000) == karaoke_service.GAP_SECONDS


@pytest.mark.asyncio
async def test_karaoke_follows_the_song_and_ends_with_it(world, monkeypatch):
    world.bot.lyrics_service = SimpleNamespace(fetch=AsyncMock(return_value=LINES))
    steps = []

    async def sleep(_seconds):
        steps.append(world.text.text())
        world.player.position += 4_000
        if len(steps) == 3:
            world.player.current = None

    monkeypatch.setattr(karaoke_service.asyncio, "sleep", sleep)
    world.player.position = 4_100
    karaoke = karaoke_service.Karaoke(world.bot)
    assert await karaoke.start(world.player, world.text, "en")
    await karaoke._tasks[1]
    assert "## Two" in steps[0] and "## Three" in steps[1] and "## Four" in steps[2]
    assert world.text.messages == {}


@pytest.mark.asyncio
async def test_karaoke_without_lyrics(world):
    world.bot.lyrics_service = SimpleNamespace(fetch=AsyncMock(return_value=None))
    assert not await karaoke_service.Karaoke(world.bot).start(world.player, world.text, "en")
    assert world.text.messages == {}


@pytest.mark.asyncio
async def test_nobody_sees_the_answer_of_a_quiz(tmp_path):
    from src.services.panel_errors import PanelError
    from src.services.queue_sync_service import QueueSyncService
    from tests.test_panel_service import make, track

    service, _bot, player = make(current=track("Secret"))
    player.store("quiz", object())
    assert "Secret" not in str(await service.handle(1, "state", {}))
    await service.on_track_start(SimpleNamespace(track=track("Secret"), player=player))
    assert await service.stored_history(1) == []
    with pytest.raises(PanelError, match="nothing_playing"):
        await service.handle(1, "lyrics", {})
    names = [name for name in dir(QueueSyncService) if "build" in name or "snapshot" in name or "serial" in name]
    assert names, "the snapshot for the website has moved"
