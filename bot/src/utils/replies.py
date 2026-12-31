"""Answers that only the user sees, and short errors for everybody."""

from __future__ import annotations

from typing import Any

import discord

from src.utils.cards import card, plain
from src.utils.i18n import language_for
from src.utils.tone import say

# How long an error stays in the channel.
ERROR_SECONDS = 10.0


async def send_private(interaction: discord.Interaction, embed: discord.Embed) -> None:
    """Answer privately, whatever the command has sent before."""
    if not interaction.response.is_done():
        await interaction.response.send_message(view=card(embed), ephemeral=True)
        return
    if interaction.response.type is discord.InteractionResponseType.deferred_channel_message:
        # The first follow-up takes over the "thinking" message and is as public as that one.
        waiting = await interaction.original_response()
        if waiting.flags.loading and not waiting.flags.ephemeral:
            await interaction.delete_original_response()
    await interaction.followup.send(view=card(embed), ephemeral=True)


async def send_short(interaction: Any, sentence: str) -> None:
    """Send one short sentence that everybody sees and that goes away by itself.

    For small mistakes with the music. What concerns one person only, such as settings or a plan, stays private.
    """
    quiet = discord.AllowedMentions.none()
    if not interaction.response.is_done():
        await interaction.response.send_message(view=plain(sentence), delete_after=ERROR_SECONDS, allowed_mentions=quiet)
        return
    message = await interaction.followup.send(view=plain(sentence), wait=True, allowed_mentions=quiet)
    if message:
        await message.delete(delay=ERROR_SECONDS)


async def short_answer(interaction: Any, text: str, **values: Any) -> None:
    """Translate a sentence into the language of the server, in its tone, and send it with ``send_short``."""
    lang = language_for(interaction, public=True)
    await send_short(interaction, say(interaction.client, getattr(interaction.guild, "id", None), text, lang, **values))
