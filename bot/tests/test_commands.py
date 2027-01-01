"""Slash commands that used to crash, jump to the wrong place or carry on after an error."""

from types import SimpleNamespace
from unittest.mock import AsyncMock

import discord
import pytest

from src.commands.music_controls import MusicControls
from src.commands.profile_commands import ProfileCommands
from src.services.dj_permission_service import DJPermissionManager
from src.services.profile_service import GuildProfileManager
from src.utils import i18n
from tests.commands_kit import _bot, _interaction


def _player(**values):
    current = SimpleNamespace(title="Song", author="Artist", duration=200_000)
    return SimpleNamespace(is_playing=True, current=current, queue=[], seek=AsyncMock(), set_volume=AsyncMock(), fetch=lambda _key: None, **values)


# ------------------------------------------------------------------ /profile set-volume
@pytest.mark.asyncio
async def test_set_volume_is_stored_and_applied(tmp_path):
    player = _player()
    bot = _bot(player, profile_manager=GuildProfileManager(path=tmp_path / "profiles.json"))
    inter = _interaction(bot)
    cog = ProfileCommands(bot)

    await cog.set_volume.callback(cog, inter, 40)

    assert bot.profile_manager.get(1).default_volume == 40
    player.set_volume.assert_awaited_once_with(40)
    assert "`40%`" in [field.value for field in inter.response.send_message.await_args.kwargs["view"].embed.fields]


# ------------------------------------------------------------------ /timeshift
@pytest.mark.asyncio
async def test_timeshift_jumps_to_the_position():
    player = _player()
    bot = _bot(player)
    cog = MusicControls(bot)
    await cog.timeshift.callback(cog, _interaction(bot), "1:30")
    player.seek.assert_awaited_once_with(90_000)


@pytest.mark.asyncio
@pytest.mark.parametrize("position", ["3:20", "99:00", "abc", "90", "-1:30", "1:-30"])
async def test_timeshift_refuses_a_wrong_position(position):
    player = _player()
    bot = _bot(player)
    inter = _interaction(bot)
    cog = MusicControls(bot)
    await cog.timeshift.callback(cog, inter, position)
    player.seek.assert_not_awaited()
    inter.response.send_message.assert_awaited_once()


# ------------------------------------------------------------------ /replay
@pytest.mark.asyncio
async def test_replay_appears_in_the_dj_log(tmp_path):
    player = _player()
    bot = _bot(player, dj_permissions=DJPermissionManager(tmp_path / "dj.json"))
    cog = MusicControls(bot)
    await cog.replay.callback(cog, _interaction(bot))
    entry = bot.dj_permissions.recent_actions(1)[-1]
    assert (entry["user_id"], entry["action"], entry["details"]) == (7, "replay", "Song")


# ------------------------------------------------------------------ /play says why it cannot start
@pytest.mark.asyncio
@pytest.mark.parametrize("locale", ["en-US", "de"])
@pytest.mark.parametrize("problem, message", [
    ("no voice channel", "Join a voice channel first, then I'll come along."),
    ("bot unknown", "I couldn't check my permissions on this server. Please try again."),
    ("no permission", "I'm missing permissions in your voice channel"),
    ("no music server", "I can't reach the music server right now. Please try again in a few minutes."),
    ("connection fails", "I couldn't join your voice channel. Please try again in a moment."),
    ("no player", "I can't reach the music server right now. Please try again in a few minutes."),
])
async def test_play_shows_its_own_message(locale, problem, message):
    bot = _bot(user=SimpleNamespace(id=99))
    bot.lavalink.node_manager = SimpleNamespace(available_nodes=[] if problem == "no music server" else ["node"])
    inter = _interaction(bot, locale=locale)
    permissions = discord.Permissions(0 if problem == "no permission" else discord.Permissions.all().value)
    connect = AsyncMock(side_effect=RuntimeError if problem == "connection fails" else None)
    channel = SimpleNamespace(permissions_for=lambda _me: permissions, connect=connect)
    inter.user.voice = None if problem == "no voice channel" else SimpleNamespace(channel=channel)
    inter.guild.me = None if problem == "bot unknown" else object()
    inter.guild.get_member = lambda _user: None
    inter.guild.voice_client = None

    async def defer():
        inter.response.type = discord.InteractionResponseType.deferred_channel_message
        inter.response.is_done = lambda: True
        inter.response.send_message.side_effect = AssertionError("answered twice")

    inter.response.defer.side_effect = defer
    inter.original_response.return_value = SimpleNamespace(flags=SimpleNamespace(loading=True, ephemeral=False))
    cog = MusicControls(bot)

    await cog.play.callback(cog, inter, "song")

    call = inter.followup.send.await_args
    if problem == "no permission":  # a list for whoever can change it
        assert call.kwargs["view"].embed.title == i18n.t(message, locale) and call.kwargs["ephemeral"] is True
        inter.delete_original_response.assert_awaited_once()  # otherwise everyone could read it
        return
    # Everybody reads it, so it is in the language of the server, and it goes away.
    assert call.kwargs["view"].text == message
    call.kwargs["wait"] is True and inter.followup.send.return_value.delete.assert_awaited_once_with(delay=10)
