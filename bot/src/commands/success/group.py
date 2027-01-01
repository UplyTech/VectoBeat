"""The group of slash commands that the files here add to."""

from __future__ import annotations

from discord import app_commands

success = app_commands.Group(
    name="success",
    description="Send requests to the developer, part of the Enterprise plan.",
    guild_only=True,
)
