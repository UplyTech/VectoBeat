"""When no other source helps."""

import pytest

from src.services.trouble.matching import same_song
from tests.trouble_kit import Server, track


@pytest.mark.asyncio
async def test_when_nothing_plays_at_all_the_queue_stays(tmp_path):
    server = Server(tmp_path)
    server.player.queue = [track(f"Song {number}") for number in range(20)]
    for _ in range(5):
        now = await server.fail()
    assert now is None and len(server.player.queue) == 16
    assert "/resume" in server.text.text()


@pytest.mark.asyncio
async def test_a_server_can_switch_the_message_off(tmp_path):
    server = Server(tmp_path, [track(source="soundcloud")], chatNotes="none")
    await server.fail()
    assert not server.text.messages


@pytest.mark.asyncio
async def test_the_rules_of_the_server_hold_for_the_other_source(tmp_path):
    server = Server(tmp_path, [track(author="Blocked Band", title="Rooftop Static", source="soundcloud")], blockedSongs="Blocked Band")
    assert (await server.fail()).title == "Next"


@pytest.mark.parametrize("other, fits", [
    (track(source="soundcloud"), True),
    (track("The Cats - Rooftop Static (Official Video)", source="soundcloud", ms=204_000), True),
    (track("Rooftop Static (Nightcore)", source="soundcloud"), False),
    (track("Rooftop Static (Live)", source="soundcloud"), False),
    (track("Rooftop", source="soundcloud"), False),
    (track("Rooftop Static", author="Somebody", ms=200_500, source="soundcloud"), True),
    (track(ms=260_000, source="soundcloud"), False),
])
def test_what_counts_as_the_same_song(other, fits):
    assert same_song(track(), other) is fits
