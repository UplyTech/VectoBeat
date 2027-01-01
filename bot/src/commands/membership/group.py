"""The group of slash commands that the files here add to."""

from __future__ import annotations

from discord import app_commands

membership = app_commands.Group(
    name="membership",
    description="See the plan of this server or book one.",
    guild_only=True,
)
