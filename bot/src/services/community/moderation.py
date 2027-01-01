"""Roles, removals and support."""

from __future__ import annotations

from typing import Any, Dict

import discord

from src.services.community.common import NOTES, short
from src.services.panel_errors import PanelError
from src.utils.cards import card
from src.utils.card_view import CardView
from src.utils.embeds import EmbedFactory
from src.utils.i18n import guild_language, t
from src.utils.legal_links import WEBSITE_URL
from src.utils.part import Part
from src.views.support_view import AnswerView


class Moderation(Part):
    """Roles, removals and support."""

    async def _role(self, home: Any, data: Dict[str, Any]) -> None:
        role = home.get_role(self.config.roles.get(str(data["role"]), 0))
        if role is None:
            return
        try:
            member = await home.fetch_member(int(data["userId"]))
        except discord.NotFound:  # no longer on our server
            return
        await (member.add_roles if data.get("on") else member.remove_roles)(role, reason="VectoBeat community")

    async def _removed(self, home: Any, data: Dict[str, Any]) -> None:
        lang = guild_language(self.bot, home)
        text = t(
            "We have taken this text off our website: **{title}**\nReason: {reason}\n\nIf you think that is wrong, write to us: {link}",
            lang, title=discord.utils.escape_markdown(short(data["title"], 120)), reason=short(data["reason"], 300), link=f"{WEBSITE_URL}/support-desk",
        )
        await self._tell(data["userId"], view=card(EmbedFactory(None, lang).warning(text)))

    async def _delete(self, _home: Any, data: Dict[str, Any]) -> None:
        try:
            thread = await self._thread(data["threadId"])
            if data.get("messageId"):
                await thread.get_partial_message(int(data["messageId"])).delete()
                return
            parent = thread.parent
            await thread.delete()
            # In a text channel the question itself stands outside of the thread, under the same ID.
            if parent is not None and not isinstance(parent, discord.ForumChannel):
                await parent.get_partial_message(thread.id).delete()
        except discord.NotFound:
            return

    # ------------------------------------------------------------------ support
    async def _support_answer(self, home: Any, data: Dict[str, Any]) -> None:
        """An answer of our team to a ticket that was opened on Discord."""
        lang = guild_language(self.bot, home)
        name = discord.utils.escape_markdown(data.get("name") or "VectoBeat")
        text = f"{t('**{name}** from our support answers:', lang, name=name)}\n\n{short(data['body'], 3800)}"
        user = await self.bot.fetch_user(int(data["userId"]))
        try:
            await user.send(view=card(EmbedFactory(None, lang).primary(short(data.get("subject") or t("Your question", lang), 250), text), AnswerView(data["ticketId"], lang)))
        except discord.Forbidden:
            # Private messages are closed. The team sees that in the ticket.
            await self.ask("ticket-undelivered", ticketId=data["ticketId"])

    async def _support_note(self, home: Any, data: Dict[str, Any]) -> None:
        lang = guild_language(self.bot, home)
        view = CardView()
        view.add_item(discord.ui.Button(label=t("Open the Control Panel", lang), url=self._link(data)))
        text = t(NOTES[data["note"]], lang, server=discord.utils.escape_markdown(data.get("server") or t("your server", lang)))
        await self._tell(data["userId"], view=card(EmbedFactory(None, lang).primary(t("From our support", lang), text), view))

    # ------------------------------------------------------------------ questions of the website
    async def home_member(self, data: Dict[str, Any]) -> Dict[str, Any]:
        """Is this person on our server, and with which roles that stand out in the member list?"""
        home = self.home
        user_id = self.bot.panel._user_id(data.get("actorId"))
        if home is None or not user_id:
            raise PanelError("bot_not_on_server", 404)
        try:
            member = home.get_member(user_id) or await home.fetch_member(user_id)
        except discord.NotFound:
            return {"member": False, "roles": []}
        except discord.HTTPException as exc:
            raise PanelError("discord_unreachable", 503) from exc
        roles = [role.name for role in sorted(member.roles, key=lambda role: -role.position) if role.hoist and not role.is_default() and not role.managed]
        return {"member": True, "roles": roles}
