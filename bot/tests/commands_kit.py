"""Values that several files of this folder share."""

import logging
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import discord

REPLIES = {"send_message", "send", "send_private", "send_short", "short_answer", "fail", "finish"}

def _interaction(bot, locale="en-US"):
    """An interaction that, like Discord, accepts only one first answer."""
    user = MagicMock(spec=discord.Member, id=7, display_name="Tim", global_name="Tim")
    user.guild_permissions = discord.Permissions(manage_guild=True)
    guild = SimpleNamespace(id=1, name="Test", shard_id=0, preferred_locale="en-US")
    answered = []

    async def answer(*_args, **_kwargs):
        assert not answered, "answered twice"
        answered.append(True)

    response = SimpleNamespace(
        send_message=AsyncMock(side_effect=answer),
        defer=AsyncMock(side_effect=answer),
        is_done=lambda: bool(answered),
        type=None,
    )
    return SimpleNamespace(
        client=bot, guild=guild, user=user, locale=locale, guild_locale="en-US", channel=None, command=None,
        response=response, followup=SimpleNamespace(send=AsyncMock()),
        original_response=AsyncMock(), delete_original_response=AsyncMock(),
    )


def _bot(player=None, **services):
    return SimpleNamespace(
        lavalink=SimpleNamespace(player_manager=SimpleNamespace(get=lambda _guild: player), get_tracks=AsyncMock()),
        logger=logging.getLogger("test"),
        **services,
    )
