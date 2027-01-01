"""The commands /ping and /uptime."""

from __future__ import annotations

import asyncio
import datetime
import time
from typing import Optional, Tuple

import discord
from discord import app_commands

from src.services.health_service import HealthState
from src.utils.cards import card
from src.utils.embeds import EmbedFactory
from src.utils.i18n import language_for, t
from src.utils.part import CommandPart


class Ping(CommandPart):
    """The commands /ping and /uptime."""

    # ------------------------------------------------------------------ commands
    @app_commands.command(name="ping", description="Check how fast I answer.")
    async def ping(self, inter: discord.Interaction) -> None:
        """Provide a quick glance at latency, uptime and shard information."""
        started_at = time.perf_counter()
        lang = language_for(inter, public=True)
        factory = EmbedFactory(inter.guild.id if inter.guild else None, lang)
        uptime_seconds = int(HealthState.uptime())
        embed = factory.primary(t("How fast I answer", lang))
        embed.set_footer(text=self._footer())

        shard_total = self.bot.shard_count or max(1, len(getattr(self.bot, "shards", {})) or 1)
        shard_id = inter.guild.shard_id + 1 if inter.guild else "–"

        gateway_best, gateway_avg, gateway_p95, shard_latencies, loop_lag_ms = self._latency_snapshot()

        # Optional service pings gathered in parallel; kept short with timeouts.
        pings: list[Tuple[str, Optional[float], bool]] = []
        playlist_service = getattr(self.bot, "playlist_service", None)
        autoplay_service = getattr(self.bot, "autoplay_service", None)
        tasks = []
        if playlist_service and hasattr(playlist_service, "ping"):
            tasks.append(asyncio.create_task(self._timed_ping(t("Playlists", lang), playlist_service.ping())))
        if autoplay_service and hasattr(autoplay_service, "ping"):
            tasks.append(asyncio.create_task(self._timed_ping(t("Autoplay", lang), autoplay_service.ping())))

        if tasks:
            done, pending = await asyncio.wait(tasks, timeout=0.75)
            for task in pending:
                task.cancel()
            for task in done:
                try:
                    pings.append(task.result())
                except Exception:
                    continue

        processing_ms = max(0.0, (time.perf_counter() - started_at) * 1000)

        embed.add_field(
            name=t("Delay to Discord", lang),
            value=self._delay_text(gateway_best, gateway_avg, gateway_p95, lang),
            inline=False,
        )
        embed.add_field(name=t("This command took", lang), value=f"`{processing_ms:.1f} ms`", inline=True)
        embed.add_field(name=t("Online for", lang), value=f"`{self._format_duration(uptime_seconds)}`", inline=True)
        embed.add_field(name="Shard", value=f"`{shard_id}/{shard_total}`", inline=True)
        if loop_lag_ms is not None:
            embed.add_field(name=t("Internal delay", lang), value=f"`{loop_lag_ms:.1f} ms`", inline=True)

        # Lavalink node visibility to highlight transport health.
        nodes = self._lavalink_nodes()
        if nodes:
            lines = []
            for node in nodes:
                status = "🟢" if node["players"] or node["playing"] is not None else "🟡"
                playing = t("{playing} of {total} players active", lang, playing=node["playing"], total=node["players"])
                lines.append(f"{status} {node['name']} (`{node['region']}`) — {playing}")
            embed.add_field(name=t("Music servers", lang), value="\n".join(lines), inline=False)

        if pings:
            ping_lines = []
            for label, duration, ok in pings:
                if ok and duration is not None:
                    ping_lines.append(f"✅ {label}: `{duration:.1f} ms`")
                else:
                    ping_lines.append(f"⚠️ {label}: {t('no answer', lang)}")
            embed.add_field(name=t("Storage", lang), value="\n".join(ping_lines), inline=False)

        await inter.response.send_message(view=card(embed))

    @app_commands.command(name="uptime", description="Show how long I have been online.")
    async def uptime(self, inter: discord.Interaction) -> None:
        """Display bot uptime along with the start timestamp."""
        lang = language_for(inter)
        factory = EmbedFactory(inter.guild.id if inter.guild else None, lang)
        uptime_seconds = HealthState.uptime()
        started_at = datetime.datetime.fromtimestamp(
            HealthState.started_at, tz=datetime.timezone.utc
        )
        uptime_hms = self._format_duration(uptime_seconds)
        embed = factory.primary(t("Online for", lang), f"`{uptime_hms}`")
        embed.add_field(name=t("Started", lang), value=self._format_datetime(started_at), inline=False)
        embed.add_field(
            name=t("Reachable", lang),
            value=t("{percent}% of the time since the first start", lang, percent=f"{HealthState.uptime_percent():.2f}"),
            inline=True,
        )
        if factory.theme.thumbnail_url:
            embed.set_thumbnail(url=factory.theme.thumbnail_url)
        await inter.response.send_message(view=card(embed), ephemeral=True)
