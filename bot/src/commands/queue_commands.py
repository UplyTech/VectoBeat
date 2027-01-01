from __future__ import annotations

from typing import Any, cast

from discord.ext import commands

from src.commands.queue.group import playlist
from src.commands.queue.ordering import Ordering
from src.commands.queue.planning import Planning
from src.commands.queue.playlist_link import PlaylistLinkChecks
from src.commands.queue.playlist_list import PlaylistShort
from src.commands.queue.playlist_load import PlaylistLoad
from src.commands.queue.playlist_refresh import PlaylistRefresh
from src.commands.queue.playlist_save import PlaylistSave
from src.commands.queue.playlist_steps import PlaylistSteps
from src.commands.queue.playlist_sync import PlaylistSync
from src.commands.queue.removing import Removing
from src.commands.queue.showing import Showing
from src.commands.queue.sorting import Sorting
from src.commands.shared.automation import Automation
from src.commands.shared.dj_guard import DJGuard
from src.commands.shared.limits import Limits
from src.commands.shared.services import Services
from src.utils.i18n import mark


class QueueCommands(
    Planning, Sorting, Showing, Removing, Ordering, PlaylistShort, PlaylistSave, PlaylistLoad, PlaylistSteps, PlaylistLinkChecks, PlaylistSync,
    PlaylistRefresh, Services, Automation, Limits, DJGuard, commands.Cog,
):
    """Queue management commands."""

    help_area = mark("Queue and playlists")
    help_place = 30

    playlist = playlist

    def __init__(self, bot: commands.Bot):
        from src.main import VectoBeat
        self.bot: VectoBeat = cast(Any, bot)


async def setup(bot) -> None:
    await bot.add_cog(QueueCommands(bot))
