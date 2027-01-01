"""Ideas, appointments and articles."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Dict, Optional

import discord

from src.services.community.common import QUIET, STATES, short
from src.utils.cards import card
from src.utils.card_view import CardView
from src.utils.embeds import EmbedFactory
from src.utils.i18n import guild_language, t
from src.utils.part import Part
from src.views.community_view import IdeaView


class Ideas(Part):
    """Ideas, appointments and articles."""

    def _idea_embed(self, data: Dict[str, Any], lang: str) -> discord.Embed:
        embed = EmbedFactory(None, lang).primary(short(data["title"], 250), short(data["body"], 1500))
        embed.url = self._link(data)
        if data.get("status") != "open":
            state = t(STATES.get(str(data.get("status")), "Open"), lang)
            embed.add_field(name=state, value=short(data.get("reason"), 1000) or "\u200b", inline=False)
        return embed

    async def _new_idea(self, home: Any, data: Dict[str, Any]) -> Optional[int]:
        channel = self._channel(home, self.config.ideas_channel_id)
        if channel is None:
            return None
        lang = guild_language(self.bot, home)
        message = await channel.send(view=card(self._idea_embed(data, lang), IdeaView(data["ideaId"], int(data["votes"]), lang)), allowed_mentions=QUIET)
        return int(message.id)

    async def _change_idea(self, home: Any, data: Dict[str, Any]) -> None:
        channel = self._channel(home, self.config.ideas_channel_id)
        if channel is None or not data.get("messageId"):
            return
        lang = guild_language(self.bot, home)
        over = data["status"] in ("done", "declined")
        try:
            await channel.get_partial_message(int(data["messageId"])).edit(
                content=None, embeds=[],  # an idea from before Components V2 still has an embed
                view=card(self._idea_embed(data, lang), None if over else IdeaView(data["ideaId"], int(data["votes"]), lang))
            )
        except discord.NotFound:
            return

    async def _idea_done(self, home: Any, data: Dict[str, Any]) -> None:
        lang = guild_language(self.bot, home)
        text = t("You suggested **{idea}**. It is there now.", lang, idea=discord.utils.escape_markdown(data["title"]))
        if data.get("reason"):
            text += f"\n\n{short(data['reason'], 600)}"
        await self._tell(data["userId"], view=card(EmbedFactory(None, lang).success(t("Your idea is done", lang), text)))

    async def _event(self, home: Any, data: Dict[str, Any]) -> Optional[int]:
        channel = self._channel(home, self.config.events_channel_id)
        if channel is None:
            return None
        lang = guild_language(self.bot, home)
        stamp = int(datetime.fromisoformat(data["startsAt"]).timestamp())
        lines = [f"<t:{stamp}:F> (<t:{stamp}:R>)", short(data.get("body"), 1000)]
        if data["kind"] == "party":
            lines.append(t("On this evening many servers hear the same playlist at the same time. Whoever runs a server can sign it up on the website.", lang))
        view = CardView()
        view.add_item(discord.ui.Button(label=t("Take part", lang) if data["kind"] == "party" else t("More about it", lang), url=self._link(data)))
        message = await channel.send(view=card(EmbedFactory(None, lang).primary(short(data["title"], 250), "\n\n".join(filter(None, lines))), view), allowed_mentions=QUIET)
        return int(message.id)

    async def _article(self, home: Any, data: Dict[str, Any]) -> Optional[int]:
        """A new article of the blog, in the language of our server."""
        channel = self._channel(home, self.config.blog_channel_id)
        if channel is None:
            return None
        lang = guild_language(self.bot, home)
        words = data["texts"].get(lang) or data["texts"]["en"]
        embed = EmbedFactory(None, lang).primary(short(words["title"], 250), short(words["excerpt"], 1000))
        embed.url = self._link(data)
        embed.set_image(url=words["picture"])
        view = CardView()
        view.add_item(discord.ui.Button(label=t("Read the article", lang), url=self._link(data)))
        message = await channel.send(view=card(embed, view), allowed_mentions=QUIET)
        return int(message.id)
