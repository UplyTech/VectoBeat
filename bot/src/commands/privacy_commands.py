"""Everyone decides about the statistics with their name."""

from __future__ import annotations

import logging
from datetime import datetime
from typing import Any, Dict

import discord
from discord import app_commands
from discord.ext import commands

from src.services.panel_errors import PanelError
from src.utils.cards import card, plain
from src.utils.command_topics import SET_UP, about
from src.utils.embeds import EmbedFactory
from src.utils.i18n import language_for, mark, t, tn

SERVERS_SHOWN = 10


class PrivacyCommands(commands.Cog):
    """The same choice as on the website, for people who only use Discord."""

    help_area = mark("Privacy")
    help_place = 110

    def __init__(self, bot: Any) -> None:
        self.bot = bot
        self.logger = logging.getLogger("VectoBeat.Privacy")

    privacy = app_commands.Group(name="privacy", description="Decide what I count about you.")

    @privacy.command(name="stats", description="Your own statistics: switch them on or off, look at them or delete them.",
                     extras=about(topic=SET_UP, place=5, words="privacy data delete datenschutz daten löschen statistik"))
    @app_commands.describe(action="What should happen?")
    @app_commands.choices(action=[
        app_commands.Choice(name="on: count my songs under my name", value="on"),
        app_commands.Choice(name="off: only count me without a name", value="off"),
        app_commands.Choice(name="show: what is stored about me", value="show"),
        app_commands.Choice(name="delete: delete everything about me", value="delete"),
    ])
    async def stats(self, inter: discord.Interaction, action: str) -> None:
        """Answer only to the person who asked."""
        await self.answer(inter, action)

    @privacy.command(name="games", description="May I react when you start a game?",
                     extras=about(topic=SET_UP, place=6, words="game presence spiel spielstart aktivität"))
    @app_commands.describe(allow="Only on servers that have a rule for it. I never store what you play.")
    async def games(self, inter: discord.Interaction, allow: bool) -> None:
        lang = language_for(inter)
        rules = self.bot.panel.rules
        await rules.choose({"actorId": str(inter.user.id), "games": allow})
        if not allow:
            text = t("I no longer look at your games.", lang)
        elif rules.sees_games:
            text = t("If a server has a rule for it, I react when you start a game. I don't store what you play. `/privacy games allow:False` ends it.", lang)
        else:
            text = t("Noted. At the moment I can't see games on any server, so nothing happens yet.", lang)
        await inter.response.send_message(view=plain(text), ephemeral=True)

    async def answer(self, inter: discord.Interaction, action: str) -> None:
        lang = language_for(inter)
        factory = EmbedFactory(inter.guild.id if inter.guild else None, lang)
        await inter.response.defer(ephemeral=True)
        steps: Dict[str, tuple[str, Dict[str, Any]]] = {
            "on": ("me-stats-set", {"on": True}),
            "off": ("me-stats-set", {"on": False}),
            "delete": ("me-stats-delete", {}),
            "show": ("me-stats", {}),
        }
        name, data = steps[action]
        try:
            own = await self.bot.panel.handle(0, name, {**data, "actorId": str(inter.user.id)})
        except PanelError as exc:
            self.logger.warning("Own statistics not available: %s", exc.code)
            text = t("I can't reach the statistics right now. Nothing was changed. Please try again later.", lang)
            await inter.followup.send(view=card(factory.error(text)), ephemeral=True)
            return
        embed = self._embed(factory, action, own, lang)
        if action == "show" and own.get("favorites"):
            text = tn("{count} song. `/favorites clear` deletes only these.", "{count} songs. `/favorites clear` deletes only these.", own["favorites"], lang)
            embed.add_field(name=t("Favorites", lang), value=text, inline=False)
        await inter.followup.send(view=card(embed), ephemeral=True)

    @staticmethod
    def _embed(factory: EmbedFactory, action: str, own: Dict[str, Any], lang: str) -> discord.Embed:
        if action == "on":
            return factory.success(
                t("Your statistics are on", lang),
                t("From now on I count which server you add how many songs on, and your name shows up there. `/privacy stats off` ends it.", lang),
            )
        if action == "off":
            return factory.success(
                t("Your statistics are off", lang),
                t("I have deleted your counts. Your songs only count in the sum of a server, without your name.", lang),
            )
        if action == "delete":
            return factory.success(
                t("Everything is deleted", lang),
                t("Your counts and favorites are gone and your ID is no longer in the song history of any server. Your statistics are off.", lang),
            )
        if not own["on"]:
            return factory.primary(
                t("Your statistics are off", lang),
                t("I count nothing under your name. The song history of a server shows for one day who added a song. `/privacy stats delete` removes you there right away.", lang),
            )
        since = f"<t:{int(datetime.fromisoformat(own['since']).timestamp())}:D>"
        embed = factory.primary(
            t("Your statistics are on", lang),
            tn("Since {since} you have added {count} song.", "Since {since} you have added {count} songs.", own["songs"], lang, since=since),
        )
        lines = [
            f"**{discord.utils.escape_markdown(entry['name'] or t('A server I have left', lang))}**: {entry['songs']}"
            for entry in own["servers"][:SERVERS_SHOWN]
        ]
        if lines:
            embed.add_field(name=t("Songs per server", lang), value="\n".join(lines), inline=False)
        return embed


async def setup(bot: Any) -> None:
    await bot.add_cog(PrivacyCommands(bot))
