"""What the bot may see on Discord."""

import logging
from typing import Any

import discord
from discord import app_commands

from src.configs.settings import CONFIG
from src.licensing.local_mode import served
from src.services import seats

INTENTS = discord.Intents.default()
INTENTS.guilds = True
INTENTS.voice_states = True
INTENTS.members = CONFIG.bot.intents.members
# Only for commands as a chat message. Without it the slash commands work as usual.
INTENTS.message_content = CONFIG.bot.intents.message_content
# Only for rules that begin with a game, see services/rules_service.py. Off unless BOT_PRESENCES is set.
INTENTS.presences = CONFIG.bot.intents.presences
MEMBER_CACHE_FLAGS = discord.MemberCacheFlags.none()
# Commands that come along to a voice channel. The others go to the bot that is already there.
STARTING = frozenset(("play", "connect", "mood", "radio", "playfile", "quiz start"))

class SeatedTree(app_commands.CommandTree[Any]):
    """Chooses the bot for a command before it runs, see services/seats.py."""

    async def interaction_check(self, interaction: discord.Interaction, /) -> bool:
        if not await served(interaction):
            return False
        name = getattr(interaction.command, "qualified_name", "")
        seats.choose(interaction.client, interaction, starting=name in STARTING)
        return True


async def _granted(http: Any) -> discord.ApplicationFlags:
    """Ask Discord which privileged intents the bot has.

    Discord refuses the connection of a bot that wants one without permission. If the
    question fails, the answer is none, so that the bot starts in any case.
    """
    try:
        info = await http.application_info()
        return discord.ApplicationFlags._from_value(int(info.get("flags") or 0))
    except Exception as exc:
        logging.getLogger("VectoBeat").warning("Could not check the privileged intents: %r", exc)
        return discord.ApplicationFlags._from_value(0)


async def may_read_messages(http: Any) -> bool:
    """Return whether the bot has the Message Content Intent."""
    flags = await _granted(http)
    return flags.gateway_message_content or flags.gateway_message_content_limited


async def may_see_games(http: Any) -> bool:
    """Return whether the bot has the Presence Intent."""
    flags = await _granted(http)
    return flags.gateway_presence or flags.gateway_presence_limited
