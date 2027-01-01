"""Values that several files of this folder share."""

from __future__ import annotations

import logging

import discord

logger = logging.getLogger("VectoBeat.PlayerMessage")
UPDATE_SECONDS = 15.0
# Discord allows about five changes in five seconds per channel.
GAP_SECONDS = 2.0
NEXT_SONGS = 3
BAR_LENGTH = 16
QUIET = discord.AllowedMentions.none()
