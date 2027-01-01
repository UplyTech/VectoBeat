"""The group of slash commands that the files here add to."""

from __future__ import annotations

from discord import app_commands

profile = app_commands.Group(
    name="profile",
    description="Choose how music plays on this server.",
    guild_only=True,
)
