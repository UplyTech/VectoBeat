"""Answers that only the user sees."""

from __future__ import annotations

import discord


async def send_private(interaction: discord.Interaction, embed: discord.Embed) -> None:
    """Answer privately, whatever the command has sent before."""
    if not interaction.response.is_done():
        await interaction.response.send_message(embed=embed, ephemeral=True)
        return
    if interaction.response.type is discord.InteractionResponseType.deferred_channel_message:
        # The first follow-up takes over the "thinking" message and is as public as that one.
        waiting = await interaction.original_response()
        if waiting.flags.loading and not waiting.flags.ephemeral:
            await interaction.delete_original_response()
    await interaction.followup.send(embed=embed, ephemeral=True)
