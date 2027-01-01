from __future__ import annotations

from typing import Any, cast

from discord.ext import commands

from src.commands.music.adding import Adding
from src.commands.music.events import QueueEvents
from src.commands.music.joining import Joining
from src.commands.music.now_playing import NowPlaying
from src.commands.music.playing import Playing
from src.commands.music.searching import Searching
from src.commands.music.skipping import Skipping
from src.commands.music.sources import Sources
from src.commands.music.transport import Transport
from src.commands.music.volume import Volume
from src.commands.music.voting import Voting
from src.commands.shared.automation import Automation
from src.commands.shared.dj_guard import DJGuard
from src.commands.shared.limits import Limits
from src.commands.shared.services import Services
from src.utils.i18n import mark


class MusicControls(
    Sources, QueueEvents, Joining, NowPlaying, Searching, Playing, Adding, Skipping, Voting, Volume, Transport,
    Services, Automation, Limits, DJGuard, commands.Cog,
):
    """Slash commands for managing playback, volume and queue behaviour."""

    help_area = mark("Music")
    help_place = 10

    def __init__(self, bot: commands.Bot):
        from src.main import VectoBeat
        self.bot: VectoBeat = cast(Any, bot)


async def setup(bot: commands.Bot):
    await bot.add_cog(MusicControls(bot))
