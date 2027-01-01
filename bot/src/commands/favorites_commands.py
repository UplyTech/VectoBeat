"""/favorites: the songs a person has kept with the heart, on every server."""

from __future__ import annotations

import logging
from typing import Any, List

import discord
from discord import app_commands
from discord.ext import commands
from redis import RedisError

from src.utils.cards import card, plain
from src.utils.card_view import CardView
from src.utils.command_topics import FUN, about
from src.utils.i18n import language_for, mark, t, tn
from src.utils.pagination import EmbedPaginator

logger = logging.getLogger("VectoBeat.Favorites")


class FavoritesCommands(commands.Cog):
    help_area = mark("Favorites")
    help_place = 40

    def __init__(self, bot: Any) -> None:
        self.bot = bot

    favorites = app_commands.Group(name="favorites", description="Your own favorite songs, on every server.")

    async def _entries(self, inter: Any) -> List[Any]:
        """Return the songs. An empty list and a failure get a private answer."""
        entries: List[Any] = []
        problem = mark("You have no favorites yet. Press the ❤️ below a song to keep it.")
        try:
            entries = await self.bot.favorites.all(inter.user.id)
        except RedisError as exc:
            logger.warning("Favourites not available: %s", exc)
            problem = mark("I can't reach your favorites right now. Please try again later.")
        if entries:
            return entries
        await inter.response.send_message(view=plain(t(problem, language_for(inter))), ephemeral=True)
        return []

    @favorites.command(name="list", description="Show your favorite songs.",
                       extras=about(topic=FUN, place=1, words="favorites favourites heart lieblingssongs lieblingslieder favoriten herz merken"))
    async def show(self, inter: discord.Interaction) -> None:
        entries = await self._entries(inter)
        if not entries:
            return
        lines = [f"**{discord.utils.escape_markdown(entry['info']['title'])}** — {discord.utils.escape_markdown(entry['info'].get('author') or '')}" for entry in entries]
        lang = language_for(inter)
        view = EmbedPaginator(lines, guild_id=inter.guild.id if inter.guild else None, lang=lang)
        view.factory.queue_page = self._page(view.factory, len(entries), lang)  # type: ignore[method-assign]
        await inter.response.send_message(view=card(view.make_embed(), view), ephemeral=True)

    @staticmethod
    def _page(factory: Any, count: int, lang: str) -> Any:
        def page(*, items: Any, page: int, pages: int) -> discord.Embed:
            embed = factory.primary(t("Your favorites", lang), "\n".join(items))
            embed.set_footer(text=f"{t('Page {page} of {pages}', lang, page=page, pages=pages)} • {tn('{count} song', '{count} songs', count, lang)}")
            return embed
        return page

    @favorites.command(name="play", description="Add your favorite songs to the queue.",
                       extras=about(topic=FUN, place=2))
    @app_commands.describe(song="Only this one. Without it I add all of them.")
    async def play(self, inter: discord.Interaction, song: str | None = None) -> None:
        if inter.guild is None:
            await inter.response.send_message(view=plain(t("This command only works on a server.", language_for(inter))), ephemeral=True)
            return
        if not await self._entries(inter):
            return
        controls = self.bot.get_cog("MusicControls")
        if not await controls._throttle_command(inter, "play"):
            return
        await inter.response.defer()
        player = await controls.come_along(inter)
        if not player:
            return
        tracks = await self.bot.favorites.tracks(inter.user.id, only=song)
        await controls.add_songs(inter, player, tracks, several=not song)

    @favorites.command(name="remove", description="Take a song out of your favorites.")
    @app_commands.describe(song="Which one?")
    async def remove(self, inter: discord.Interaction, song: str) -> None:
        entries = await self._entries(inter)
        if not entries:
            return
        lang = language_for(inter)
        entry = next((entry for entry in entries if song in (entry["id"], entry["info"]["title"])), None)
        if entry is None:
            await inter.response.send_message(view=plain(t("This song is not in your favorites.", lang)), ephemeral=True)
            return
        await self.bot.favorites.remove(inter.user.id, entry["id"])
        await inter.response.send_message(view=plain(t("Removed from your favorites.", lang)), ephemeral=True)

    @favorites.command(name="clear", description="Delete all your favorites.")
    async def clear(self, inter: discord.Interaction) -> None:
        """Ask first, there is no way back."""
        entries = await self._entries(inter)
        if not entries:
            return
        lang = language_for(inter)
        text = tn("Delete {count} song from your favorites? This cannot be undone.",
                  "Delete all {count} songs from your favorites? This cannot be undone.", len(entries), lang)
        await inter.response.send_message(view=plain(text, ClearView(self.bot, lang)), ephemeral=True)

    @play.autocomplete("song")
    @remove.autocomplete("song")
    async def songs(self, inter: discord.Interaction, current: str) -> List[app_commands.Choice[str]]:
        try:
            entries = await self.bot.favorites.all(inter.user.id)
        except RedisError:
            return []
        names = [(f"{entry['info']['title']} — {entry['info'].get('author') or ''}"[:100], entry["id"]) for entry in entries]
        return [app_commands.Choice(name=name, value=field) for name, field in names if current.lower() in name.lower()][:25]


class ClearView(CardView):
    def __init__(self, bot: Any, lang: str) -> None:
        super().__init__(timeout=60)
        self.bot = bot
        self.yes.label = t("Delete all", lang)

    @discord.ui.button(style=discord.ButtonStyle.danger)
    async def yes(self, interaction: discord.Interaction, _button: discord.ui.Button[Any]) -> None:
        await self.bot.favorites.clear(interaction.user.id)
        await interaction.response.edit_message(view=plain(t("Your favorites are deleted.", language_for(interaction))))


async def setup(bot: Any) -> None:
    await bot.add_cog(FavoritesCommands(bot))
