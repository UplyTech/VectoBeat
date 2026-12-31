"""Lets a slash command answer a chat message.

``MessageInteraction`` has the parts of ``discord.Interaction`` that the music commands use.
Buttons in an answer need nothing from here, Discord sends a real interaction for them.
"""

from __future__ import annotations

import asyncio
from typing import Any, Optional, Set

import discord

# How long an answer stays that only the user would see after a slash command.
PRIVATE_ANSWER_SECONDS = 15.0

_running: Set[asyncio.Task[None]] = set()


class FadingMessage:
    """An answer that deletes itself: after a short time, or once its buttons stop working."""

    def __init__(self, message: discord.Message, view: Optional[discord.ui.View] = None) -> None:
        self._message = message
        # Text without buttons is a view too, but nothing on it can be pressed.
        self._view = view if view is not None and view.children and not view.is_finished() else None
        self._start()

    def __getattr__(self, name: str) -> Any:
        return getattr(self._message, name)

    async def edit(self, **changes: Any) -> FadingMessage:
        """Change the answer. The user gets the full time again to read it."""
        await self._message.edit(**changes)
        if not self._view:
            self._task.cancel()
            self._start()
        return self

    def _start(self) -> None:
        self._task = asyncio.create_task(self._fade())
        _running.add(self._task)
        self._task.add_done_callback(_running.discard)

    async def _fade(self) -> None:
        if self._view:
            await self._view.wait()
        else:
            await asyncio.sleep(PRIVATE_ANSWER_SECONDS)
        try:
            await self._message.delete()
        except discord.HTTPException:
            pass


class MessageInteraction:
    """A chat message in the shape of an interaction."""

    def __init__(self, bot: Any, message: discord.Message) -> None:
        self.client = bot
        self.id = message.id
        self.user = message.author
        self.guild = message.guild
        self.channel = message.channel
        self.created_at = message.created_at
        # A message does not tell the language of its author.
        self.locale = self.guild_locale = getattr(message.guild, "preferred_locale", None)
        self.response = _Response(self)
        self.followup = _Followup(self)
        self._message = message
        self._answer: Any = None

    async def answer(self, content: Optional[str] = None, *, ephemeral: bool = False, **parts: Any) -> Any:
        """Reply to the message. Nobody is notified, whatever the text contains."""
        parts["allowed_mentions"] = discord.AllowedMentions.none()
        sent = await self.channel.send(
            content,
            reference=self._message.to_reference(fail_if_not_exists=False),
            **parts,
        )
        result = FadingMessage(sent, parts.get("view")) if ephemeral else sent
        self._answer = self._answer or result
        return result

    async def original_response(self) -> Any:
        return self._answer

    async def edit_original_response(self, **changes: Any) -> Any:
        return await self._answer.edit(**changes) if self._answer else None

    async def delete_original_response(self) -> None:
        if self._answer:
            await self._answer.delete()


class _Response:
    """The first answer."""

    type = None

    def __init__(self, inter: MessageInteraction) -> None:
        self._inter = inter
        self._done = False

    def is_done(self) -> bool:
        return self._done

    async def defer(self, **_options: Any) -> None:
        """Show that the bot is typing."""
        self._done = True
        try:
            await self._inter.channel.typing()
        except discord.HTTPException:
            pass

    async def send_message(self, content: Optional[str] = None, **parts: Any) -> None:
        await self._inter.answer(content, **parts)
        self._done = True


class _Followup:
    """Every further answer."""

    def __init__(self, inter: MessageInteraction) -> None:
        self._inter = inter

    async def send(self, content: Optional[str] = None, *, wait: bool = False, **parts: Any) -> Any:
        return await self._inter.answer(content, **parts)


class TidyInteraction(MessageInteraction):
    """For the music channel: every answer goes away by itself, and the message it belongs to does too."""

    async def answer(self, content: Optional[str] = None, *, ephemeral: bool = False, **parts: Any) -> Any:
        parts["allowed_mentions"] = discord.AllowedMentions.none()
        result = FadingMessage(await self.channel.send(content, **parts), parts.get("view"))
        self._answer = self._answer or result
        return result
