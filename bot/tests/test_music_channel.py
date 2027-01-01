"""The channel where a message is the name of a song, the greeting and /help."""

from unittest.mock import AsyncMock, MagicMock

import discord
import pytest

from src.events.music_channel_events import MusicChannelEvents
from tests.music_channel_kit import world


async def write(world, content, *, channel=None, attachments=(), bot=False):
    channel = channel or world.music
    channel.last_message_id = (channel.last_message_id or 100) + 1
    channel.messages[channel.last_message_id] = {"content": content}
    number = channel.last_message_id
    message = MagicMock(id=number, content=content, guild=world.guild, channel=channel, webhook_id=None, attachments=list(attachments))
    message.author.bot = bot
    message.is_system.return_value = False
    message.delete = AsyncMock(side_effect=lambda: channel.messages.pop(number, None))
    await MusicChannelEvents(world.bot).on_message(message)
    return message


@pytest.mark.asyncio
async def test_a_message_is_a_song_and_goes_away(world):
    message = await write(world, "Daft Punk One More Time")
    assert world.played == ["Daft Punk One More Time"]
    message.delete.assert_awaited_once()


@pytest.mark.asyncio
async def test_other_channels_bots_and_commands_are_left_alone(world):
    await write(world, "hello", channel=world.text)
    await write(world, "hello", bot=True)
    command = await write(world, "!skip")
    assert world.played == []
    command.delete.assert_awaited_once()  # events/prefix_events.py runs it
    world.bot.intents = discord.Intents.none()
    await write(world, "hello")
    assert world.played == []


@pytest.mark.asyncio
async def test_chatting_is_not_a_search(world):
    await write(world, "a\nb")
    await write(world, "x" * 301)
    assert world.played == []
    assert "Write just the name" in world.music.text()


@pytest.mark.asyncio
async def test_without_the_right_to_delete_it_says_so_once(world):
    world.music.rights = discord.Permissions(view_channel=True, send_messages=True, embed_links=True)
    first, second = await write(world, "One"), await write(world, "Two")
    first.delete.assert_not_awaited()
    second.delete.assert_not_awaited()
    assert world.played == ["One", "Two"]
    hints = [message for message in world.music.messages.values() if "Manage Messages" in str(message.get("content"))]
    assert len(hints) == 1


@pytest.mark.asyncio
async def test_the_player_stays_at_the_bottom(world):
    world.music.rights = discord.Permissions(view_channel=True, send_messages=True, embed_links=True)
    world.bot.profile_manager.get(1).music_channel_told = True
    await world.session.started(world.player, world.player.current)
    await write(world, "One")
    world.session.close and world.session.messages.close()
    assert len(world.music.buttons()) == 8 and world.music.last_message_id == max(world.music.messages)
    assert sum(isinstance(message.get("view"), discord.ui.LayoutView) for message in world.music.messages.values()) == 1
    assert world.text.messages == {}
