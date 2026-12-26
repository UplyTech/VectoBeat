"""Songs saved in a playlist or in the autoplay history have to come back as playable songs."""

import json

import lavalink
import pytest

from src.services.autoplay_service import AutoplayService
from src.services.playlist_service import PlaylistService


def song():
    info = {"identifier": "x", "isSeekable": True, "author": "A", "length": 1000, "isStream": False, "position": 0,
            "title": "T", "uri": "https://example.test/x", "sourceName": "youtube", "artworkUrl": "https://example.test/x.png"}
    return lavalink.AudioTrack({"encoded": "QAAA", "info": info}, requester=5)


def check(track, requester):
    assert (track.track, track.identifier, track.title, track.duration) == ("QAAA", "x", "T", 1000)
    assert track.source_name == "youtube" and track.artwork_url.endswith("x.png")
    assert track.requester == requester


# Written before `encoded`, `isSeekable` and `isStream` were stored.
OLD = {"track": "QAAA", "requester": 7, "info": {
    "identifier": "x", "author": "A", "length": 1000, "title": "T", "uri": None, "sourceName": "youtube", "artworkUrl": "x.png"}}


def test_playlist_round_trip():
    stored = json.loads(json.dumps(PlaylistService._serialise([song()])))
    [track] = PlaylistService._deserialise(stored)
    check(track, 5)


def test_autoplay_round_trip():
    stored = json.loads(json.dumps(AutoplayService._serialise_track(song())))
    check(AutoplayService._deserialise_track(stored, requester=9), 9)


def test_playlists_stored_earlier_still_load():
    [track] = PlaylistService._deserialise([OLD])
    check(track, 7)


@pytest.mark.parametrize("entry", [{}, {"track": "QAAA"}, {"info": OLD["info"]}, {"track": "QAAA", "info": {"title": "T"}}])
def test_broken_entries_are_left_out(entry):
    assert PlaylistService._deserialise([entry, OLD])[0].requester == 7
    assert AutoplayService._deserialise_track(entry) is None
