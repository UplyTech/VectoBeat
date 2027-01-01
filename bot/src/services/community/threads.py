"""Creates and answers forum threads on Discord."""

from __future__ import annotations

from typing import Any, Dict, Optional

import discord

from src.services.community.common import QUIET, logger, short
from src.utils.cards import plain
from src.utils.i18n import guild_language, t
from src.utils.legal_links import WEBSITE_URL
from src.utils.part import Part
from src.views.community_view import ForumChoiceView


class Threads(Part):
    """Creates and answers forum threads on Discord."""

    @staticmethod
    def _link(data: Dict[str, Any]) -> str:
        return f"{WEBSITE_URL}{data.get('path') or ''}"

    def _channel(self, home: Any, channel_id: Optional[int]) -> Any:
        return home.get_channel(channel_id) if channel_id else None

    async def _thread(self, thread_id: Any) -> Any:
        known = self.home.get_thread(int(thread_id))
        return known or await self.bot.fetch_channel(int(thread_id))

    async def _tell(self, user_id: Any, **parts: Any) -> None:
        """Write a private message. Who has closed them simply gets none."""
        try:
            user = await self.bot.fetch_user(int(user_id))
            await user.send(**parts)
        except (discord.Forbidden, discord.NotFound) as exc:
            logger.info("Private message not delivered: %s", exc)

    async def _new_thread(self, home: Any, data: Dict[str, Any]) -> Optional[int]:
        """A question from the website becomes a thread. The first message says what happens with answers."""
        channel = self._channel(home, self.config.forum_channel_id)
        if channel is None:
            return None
        lang = guild_language(self.bot, home)
        text = f"{short(data['body'], 1700)}\n\n[{t('Read it on the website', lang)}]({self._link(data)})"
        name = short(data["title"], 100)
        if isinstance(channel, discord.ForumChannel):
            thread = (await channel.create_thread(name=name, view=plain(text), allowed_mentions=QUIET)).thread
        else:
            message = await channel.send(view=plain(f"**{discord.utils.escape_markdown(name)}**\n{text}"), allowed_mentions=QUIET)
            thread = await message.create_thread(name=name)
        note = t(
            "Answers in this thread also appear in the forum on our website, without your name. "
            "If you want your name there, or do not want your answers there at all, press a button. "
            "If you delete an answer here, it goes there too.",
            lang,
        )
        await thread.send(view=plain(note, ForumChoiceView(lang)), silent=True)
        return int(thread.id)

    async def _reply(self, _home: Any, data: Dict[str, Any]) -> Optional[int]:
        thread = await self._thread(data["threadId"])
        lang = guild_language(self.bot, self.home)
        who = discord.utils.escape_markdown(data.get("name") or t("Somebody", lang))
        message = await thread.send(view=plain(f"{t('**{name}** in the forum:', lang, name=who)}\n{short(data['body'], 1800)}"), allowed_mentions=QUIET)
        return int(message.id)

    # ------------------------------------------------------------------ from Discord to the website
    def is_forum_thread(self, channel: Any) -> bool:
        return bool(self.config.forum_channel_id) and getattr(channel, "parent_id", None) == self.config.forum_channel_id

    async def thread_message(self, message: Any) -> str:
        """Pass an answer on. Returns what became of it."""
        answer = await self.ask(
            "reply", threadId=str(message.channel.id), messageId=str(message.id), userId=str(message.author.id),
            name=message.author.display_name, text=message.clean_content,
        )
        return str((answer or {}).get("state") or "failed")

    def message_deleted(self, message_id: int) -> None:
        self._later(self.ask("reply-deleted", messageId=str(message_id)))
