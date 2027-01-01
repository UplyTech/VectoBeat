"""Values that several files of this folder share."""

from __future__ import annotations

import logging

import discord

ANSWER_SECONDS = 20.0
REVEAL_SECONDS = 6.0
CHOICES = 4
# After so many rounds without any answer nobody is playing any more.
SILENT_ROUNDS = 3
SHOWN = 10
QUIET = discord.AllowedMentions.none()
logger = logging.getLogger("VectoBeat.Quiz")
