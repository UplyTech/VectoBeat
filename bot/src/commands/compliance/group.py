"""The group of slash commands that the files here add to."""

from __future__ import annotations

from discord import app_commands

compliance = app_commands.Group(name="compliance", description="Export or delete the activity log of this server.", guild_only=True)
