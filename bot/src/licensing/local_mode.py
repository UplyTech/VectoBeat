"""Without a licence the bot answers on one server only. It never leaves the others by itself."""

from typing import Any, Optional

import discord

from src.utils.cards import plain
from src.utils.i18n import language_for, t


def may_serve(bot: Any, guild_id: Optional[int]) -> bool:
    licensing = getattr(bot, "licensing", None)
    return licensing is None or licensing.may_serve(guild_id)


async def served(inter: discord.Interaction) -> bool:
    """Whether the command may run. If not, the person reads why."""
    if may_serve(inter.client, getattr(inter, "guild_id", None) or getattr(inter.guild, "id", None)):
        return True
    text = t("This copy of VectoBeat has no licence, so it only plays on one server. Whoever runs it can ask UplyTech for one.", language_for(inter))
    await inter.response.send_message(view=plain(text), ephemeral=True)
    return False
