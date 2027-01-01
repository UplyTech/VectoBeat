"""One private message to the person who has added the bot. Nothing is written on the server."""

from __future__ import annotations

import asyncio
import logging
from typing import Any, Optional

import discord
from discord.ext import commands

from src.utils.cards import card
from src.utils.card_view import CardView
from src.utils.embeds import EmbedFactory
from src.utils.i18n import guild_language, t
from src.utils.legal_links import WEBSITE_URL

logger = logging.getLogger("VectoBeat.Greeting")
# Discord sometimes writes its audit log a moment later.
AUDIT_LOG_SECONDS = 2.0


class GreetingEvents(commands.Cog):
    def __init__(self, bot: Any) -> None:
        self.bot = bot

    async def _inviter(self, guild: discord.Guild) -> Optional[Any]:
        """Return who has added the bot. Without a look into the audit log it is the owner."""
        if guild.me.guild_permissions.view_audit_log:
            for wait in (0.0, AUDIT_LOG_SECONDS):
                await asyncio.sleep(wait)
                try:
                    async for entry in guild.audit_logs(action=discord.AuditLogAction.bot_add, limit=10):
                        if getattr(entry.target, "id", None) == self.bot.user.id and entry.user:
                            return entry.user
                except discord.HTTPException:
                    break
        if guild.owner or not guild.owner_id:
            return guild.owner
        try:
            return await self.bot.fetch_user(guild.owner_id)
        except discord.HTTPException:
            return None

    @commands.Cog.listener()
    async def on_guild_join(self, guild: discord.Guild) -> None:
        person = await self._inviter(guild)
        if person is None or person.bot:
            return
        lang = guild_language(self.bot, guild)
        embed = EmbedFactory(None, lang).primary(
            t("Thanks for adding me!", lang),
            t(
                "I'm on **{server}** now. Join a voice channel there and try this:\n`/play Daft Punk One More Time`\n\n"
                "Five short questions set me up for your server.",
                lang, server=discord.utils.escape_markdown(guild.name),
            ),
        )
        view = CardView()
        view.add_item(discord.ui.Button(label=t("Set up the server", lang), url=f"{WEBSITE_URL}/welcome?guild={guild.id}"))
        try:
            await person.send(view=card(embed, view))
        except discord.HTTPException as exc:
            logger.info("Greeting not delivered: %s", exc)  # private messages are closed


async def setup(bot: Any) -> None:
    await bot.add_cog(GreetingEvents(bot))
