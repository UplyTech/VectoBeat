"""The group of slash commands that the files here add to."""

from __future__ import annotations

from discord import app_commands

# ------------------------------------------------------------------ playlist management
playlist = app_commands.Group(
    name="playlist",
    description="Save the queue as a playlist and load it again.",
    guild_only=True,
)
