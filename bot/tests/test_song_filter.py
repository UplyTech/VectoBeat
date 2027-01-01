"""Block list, explicit titles, streamer mode and taking turns."""

from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest

from src.services import song_filter
from src.services.song_filter import check, credit, is_explicit
from src.services.voting.rules import take_turns
from tests.test_tone_and_errors import bot_with


def song(title, author="Artist", source="youtube", uri=None, requester=0):
    return SimpleNamespace(title=title, author=author, source_name=source, uri=uri or f"https://youtu.be/{title}", identifier=title, requester=requester, duration=1000)


@pytest.mark.parametrize("title, marked", [
    ("Song (Explicit)", True), ("Song [Explicit Version]", True), ("Song - explicit lyrics", True), ("Song 🅴", True), ("Song (Uncensored)", True),
    ("Song", False), ("Explicit", False), ("Song (Clean)", False),
])
def test_only_marked_titles_count_as_explicit(title, marked):
    assert is_explicit(title) is marked


@pytest.mark.asyncio
async def test_block_list_matches_whole_words_in_title_and_artist():
    settings = {"blockedSongs": "baby shark, Nick\n x"}
    result = await check(settings, [song("Baby Shark Dance"), song("Hit", "Nick"), song("Hit", "Nickelback"), song("x"), song("Fine")])
    assert [track.title for track in result.tracks] == ["Hit", "x", "Fine"]
    assert (result.blocked, result.explicit, result.not_free) == (2, 0, 0)


@pytest.mark.asyncio
async def test_without_settings_everything_passes():
    songs = [song("A (Explicit)")]
    assert (await check({}, songs)).tracks == songs
    assert (await check({"blockExplicit": True}, songs)).explicit == 1


@pytest.mark.asyncio
async def test_streamer_mode_lets_only_checked_sources_through(monkeypatch):
    owner = AsyncMock(side_effect=lambda uri: {"https://youtu.be/real": "https://www.youtube.com/@NoCopyrightSounds"}.get(uri, "https://www.youtube.com/@fake"))
    monkeypatch.setattr(song_filter, "_channel_of", owner)
    monkeypatch.setattr(song_filter, "_checked", {})
    songs = [
        song("real", "NoCopyrightSounds"), song("copy", "NoCopyrightSounds"), song("hit"),
        song("cloud", "NCS", "soundcloud", "https://soundcloud.com/nocopyrightsounds/cloud"), song("other", "NCS", "soundcloud", "https://soundcloud.com/nocopyrightsounds-fan/x"),
        song("piece", "?", "http", "https://incompetech.com/music/royalty-free/mp3-royaltyfree/Piece.mp3"), song("trick", "?", "http", "https://incompetech.com.evil.test/a.mp3"),
    ]
    result = await check({"streamerMode": True}, songs)
    assert [track.title for track in result.tracks] == ["real", "cloud", "piece"] and result.not_free == 4
    await check({"streamerMode": True}, songs)
    assert owner.await_count == 2  # only songs that say they are from there, and each once
    assert "NoCopyrightSounds" in credit(songs[0]) and "CC BY 4.0" in credit(songs[5]) and credit(songs[2]) is None


@pytest.mark.asyncio
async def test_a_failed_lookup_is_not_free(monkeypatch):
    monkeypatch.setattr(song_filter, "_channel_of", AsyncMock(side_effect=OSError))
    monkeypatch.setattr(song_filter, "_checked", {})
    assert (await check({"streamerMode": True}, [song("real", "NoCopyrightSounds")])).tracks == []


@pytest.mark.asyncio
async def test_every_way_to_add_songs_uses_the_filter(monkeypatch):
    settings = bot_with(blockedSongs="shark").server_settings
    kept, _sources, _level = await settings.filter_tracks_for_guild(1, [song("Shark"), song("Fine")])
    assert [track.title for track in kept] == ["Fine"]
    # Streamer mode has its own list of sources. The free plan would leave out direct links.
    settings = bot_with(streamerMode=True).server_settings
    piece = song("piece", "?", "http", "https://incompetech.com/a.mp3")
    assert (await settings.filter_tracks_for_guild(1, [piece, song("hit")]))[0] == [piece]


@pytest.mark.parametrize("current, queue, expected", [
    (None, "a1 a2 a3 b1", "a1 b1 a2 a3"),
    ("a0", "a1 a2 b1 c1", "b1 c1 a1 a2"),
    ("a0", "b1 a1 b2 a2", "b1 a1 b2 a2"),
    (None, "a1 a2", "a1 a2"),
    (None, "", ""),
])
def test_people_take_turns(current, queue, expected):
    def entry(name):
        return song(name, requester=ord(name[0]))
    songs = [entry(name) for name in queue.split()]
    take_turns(songs, entry(current) if current else None)
    assert " ".join(track.title for track in songs) == expected
