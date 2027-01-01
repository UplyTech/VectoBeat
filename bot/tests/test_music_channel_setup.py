"""Setting up the music channel, and the greeting after the invitation."""

from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import discord
import pytest
from tests.session_world import BOT, http_error

from src.commands.music_channel_commands import MusicChannelCommands
from src.events.greeting_events import GreetingEvents
from tests.music_channel_kit import world


def interaction(world, *, admin=True):
    user = MagicMock(spec=discord.Member, id=7)
    user.guild_permissions = discord.Permissions(manage_guild=admin)
    return SimpleNamespace(
        client=world.bot, guild=world.guild, user=user, locale="en-US", guild_locale="en-US", channel=SimpleNamespace(category=None),
        response=SimpleNamespace(send_message=AsyncMock(), defer=AsyncMock(), is_done=lambda: False), followup=SimpleNamespace(send=AsyncMock()))


async def run(world, name, *arguments, **options):
    inter = interaction(world, **options)
    cog = MusicChannelCommands(world.bot)
    await getattr(cog, name).callback(cog, inter, *arguments)
    send = inter.followup.send if inter.followup.send.await_count else inter.response.send_message
    view = send.await_args.kwargs["view"]
    return str(view.embed.description if view.embed else view.text)


@pytest.mark.asyncio
async def test_create_names_the_missing_right(world):
    world.bot.profile_manager.get(1).music_channel_id, world.player.current = "", None
    world.guild.me = SimpleNamespace(guild_permissions=discord.Permissions())
    world.guild.create_text_channel = AsyncMock(return_value=world.music)
    assert "Manage Channels" in await run(world, "create")
    world.guild.create_text_channel.assert_not_awaited()
    world.guild.me.guild_permissions = discord.Permissions(manage_channels=True)
    assert "<#21>" in await run(world, "create")
    assert world.bot.profile_manager.get(1).music_channel_id == "21"
    assert "Write the name of a song" in world.music.text()
    assert "<#21>" in await run(world, "create")  # one is enough
    world.guild.create_text_channel.assert_awaited_once()


@pytest.mark.asyncio
async def test_set_and_off(world):
    world.text.rights = discord.Permissions(view_channel=True, send_messages=True)
    assert "Embed Links" in await run(world, "choose", world.text)
    assert world.bot.profile_manager.get(1).music_channel_id == "21"
    world.text.rights = discord.Permissions(view_channel=True, send_messages=True, embed_links=True)
    assert "Manage Messages" in await run(world, "choose", world.text)  # works, but not tidy
    assert world.bot.profile_manager.get(1).music_channel_id == "20"
    await run(world, "off")
    assert world.bot.profile_manager.get(1).music_channel_id == "" and world.text.messages == {}


@pytest.mark.asyncio
async def test_only_who_manages_the_server_and_only_if_messages_can_be_read(world):
    assert "Manage Server" in await run(world, "off", admin=False)
    world.bot.intents = discord.Intents.none()
    assert "`/play`" in await run(world, "choose", world.text)
    assert world.bot.profile_manager.get(1).music_channel_id == "21"


# ------------------------------------------------------------------ greeting
def joined(world, *, may_look=True, entries=()):
    owner = SimpleNamespace(id=1, bot=False, send=AsyncMock())

    async def audit_logs(**_options):
        for entry in entries:
            yield entry

    world.guild.me = SimpleNamespace(guild_permissions=discord.Permissions(view_audit_log=may_look))
    world.guild.owner, world.guild.owner_id = owner, 1
    world.guild.audit_logs = audit_logs
    return owner


@pytest.mark.asyncio
@pytest.mark.parametrize("may_look", [True, False])
async def test_only_who_invited_the_bot_gets_a_message(world, may_look):
    admin = SimpleNamespace(id=5, bot=False, send=AsyncMock())
    other = SimpleNamespace(target=SimpleNamespace(id=1234), user=SimpleNamespace(send=AsyncMock()))
    owner = joined(world, may_look=may_look, entries=[other, SimpleNamespace(target=SimpleNamespace(id=BOT), user=admin)])
    await GreetingEvents(world.bot).on_guild_join(world.guild)
    told, silent = (admin, owner) if may_look else (owner, admin)
    silent.send.assert_not_awaited()
    message = told.send.await_args.kwargs
    assert "/play" in message["view"].embed.description and "Friday Lounge" in message["view"].embed.description
    assert message["view"].children[0].url == "https://vectobeat.uplytech.de/welcome?guild=1"
    assert world.text.messages == world.music.messages == {}


@pytest.mark.asyncio
async def test_closed_private_messages_are_no_problem(world):
    owner = joined(world, may_look=False)
    owner.send.side_effect = http_error(discord.Forbidden, 403)
    await GreetingEvents(world.bot).on_guild_join(world.guild)
    assert world.text.messages == {}
