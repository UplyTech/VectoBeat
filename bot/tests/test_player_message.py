"""The message with cover, progress and buttons."""

import discord
import pytest
from tests.session_world import http_error

from tests.player_message_kit import start, world


@pytest.mark.asyncio
async def test_it_shows_cover_progress_next_songs_and_who_asked(world):
    world.configure(brandingAccentColor="#123456")
    await start(world)
    view = world.text.messages[101]["view"]
    kinds = {type(item) for item in view.walk_children()}
    assert {discord.ui.Container, discord.ui.MediaGallery, discord.ui.Section, discord.ui.Thumbnail, discord.ui.ActionRow} <= kinds
    assert view.children[0].accent_colour == 0x123456
    text = world.text.text()
    assert "Song" in text and "0:50" in text and "3:20" in text and "Kaya" in text
    assert "Two" in text and "Four" in text and "Five" not in text and "1 more" in text
    assert {button.custom_id for button in world.text.buttons()} == {
        f"vb:player:{name}" for name in ("pause", "skip", "stop", "quieter", "louder", "queue", "lyrics", "heart")}
    assert view.is_finished()  # otherwise every message would stay in memory; the persistent view answers


@pytest.mark.asyncio
async def test_without_components_v2_the_embed_is_sent(world):
    world.text.fail["layout"] = http_error()
    await start(world)
    message = world.text.messages[101]
    assert message["view"].embed.title == "Song" and len(world.text.buttons()) == 8
    world.player.paused = True
    await world.session.messages.refresh(1)
    assert world.text.messages[101]["view"].embed and world.text.calls[-1] == ("edit", 101)


@pytest.mark.asyncio
async def test_one_message_updates_itself_and_moves_down_if_somebody_wrote(world):
    await start(world)
    await start(world, "Next")
    assert list(world.text.messages) == [101] and "Next" in world.text.text()
    await world.text.send("chat")
    await start(world, "Third")
    assert list(world.text.messages) == [102, 103] and "Third" in world.text.text()


@pytest.mark.asyncio
async def test_one_per_song_leaves_the_old_ones_without_buttons(world):
    world.configure(playerMessage="per_song")
    await start(world)
    await start(world, "Next")
    assert list(world.text.messages) == [101, 102]
    assert world.text.buttons(101) == [] and len(world.text.buttons(102)) == 8


@pytest.mark.asyncio
async def test_only_on_request(world):
    world.configure(playerMessage="on_request")
    await start(world)
    assert world.text.messages == {}
    assert await world.session.messages.show(world.player, world.text)
    await start(world, "Next")
    assert list(world.text.messages) == [101] and "Next" in world.text.text()


@pytest.mark.asyncio
async def test_it_is_only_edited_when_something_changed(world):
    await start(world)
    before = len(world.text.calls)
    assert await world.session.messages.refresh(1)
    assert len(world.text.calls) == before
    world.player.position += 15_000
    await world.session.messages.refresh(1)
    assert len(world.text.calls) == before + 1
    world.player.current = None
    assert not await world.session.messages.refresh(1)  # ends the loop
