"""Lifecycle hooks for updating presence and handling readiness."""

import asyncio
import logging

import discord
from discord.ext import commands, tasks

from src.events.lifecycle.presence import Presence

log = logging.getLogger(__name__)

class LifecycleEvents(Presence, commands.Cog):
    """Handles ready events and safe rotating presence updates."""

    def __init__(self, bot: commands.Bot) -> None:
        self.bot = bot
        # Everyone sees the same status, whatever their language, so it has no words to translate.
        self._status_templates = [
            "🎵 /play | Shard {shard}/{total}",
            "📡 {latency} ms",
            "🏠 {guilds}",
            "❔ /help",
            "👥 {users}",
        ]
        self._status_index = 0
        self._ready = asyncio.Event()

    async def cog_unload(self) -> None:
        self.rotate_status.cancel()

    # -------------------- EVENTS --------------------

    @commands.Cog.listener()
    async def on_ready(self) -> None:
        log.info("Bot ready – initializing presence system.")
        self._ready.set()

        if not self.rotate_status.is_running():
            self.rotate_status.start()

        await self._safe_presence_update(initial=True)

    @commands.Cog.listener()
    async def on_resumed(self) -> None:
        log.warning("Connection resumed – refreshing presence.")
        await self._safe_presence_update(initial=True)

    @commands.Cog.listener()
    async def on_guild_join(self, guild: discord.Guild) -> None:
        log.info("Joined new guild: %s (%s)", guild.name, guild.id)
        current_max_capacity = (self.bot.shard_count or 1) * 5
        current_guilds = len(self.bot.guilds)
        if current_guilds > current_max_capacity:
            log.critical(
                "SHARD LIMIT BREACHED: Bot is in %d guilds, but only has %d shards (Max %d). Enforcing recalculation restart.",
                current_guilds, self.bot.shard_count, current_max_capacity
            )
            # Rebalance shards by requesting the supervisor to orchestrate a restart.
            supervisor = getattr(self.bot, "shard_supervisor", None)
            if supervisor:
                if not hasattr(self, "_active_tasks"):
                    self._active_tasks = set()
                task = asyncio.create_task(supervisor.request_restart())
                self._active_tasks.add(task)
                task.add_done_callback(self._active_tasks.discard)

    @commands.Cog.listener()
    async def on_shard_ready(self, shard_id: int) -> None:
        log.info(f"Shard {shard_id} is ready.")

    @commands.Cog.listener()
    async def on_shard_disconnect(self, shard_id: int) -> None:
        log.warning(f"Shard {shard_id} disconnected.")

    # -------------------- LOOP --------------------

    @tasks.loop(seconds=45)
    async def rotate_status(self) -> None:
        await self._ready.wait()
        await self._safe_presence_update()

    @rotate_status.before_loop
    async def before_rotate_status(self) -> None:
        await self.bot.wait_until_ready()

    # -------------------- CORE LOGIC --------------------

    # -------------------- UTIL --------------------

    def _latency_lookup(self) -> dict[int, int]:
        monitor = getattr(self.bot, "latency_monitor", None)
        if monitor:
            return {
                sid: int(lat) if lat != float("inf") else -1
                for sid, lat in monitor.snapshot().shards.items()
            }
        return {sid: int(lat * 1000) for sid, lat in getattr(self.bot, "latencies", [])}


async def setup(bot: commands.Bot) -> None:
    await bot.add_cog(LifecycleEvents(bot))
