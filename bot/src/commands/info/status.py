"""The command /status."""

from __future__ import annotations

import platform

import discord
from discord import app_commands

from src.services.health_service import HealthState
from src.utils.cards import card
from src.utils.embeds import EmbedFactory
from src.utils.i18n import language_for, t, tn
from src.utils.part import CommandPart


class Status(CommandPart):
    """The command /status."""

    @app_commands.command(name="status", description="Show in detail how the bot is running.")
    async def status(self, inter: discord.Interaction) -> None:
        """Provide deep diagnostics including latencies, guild footprint and process metrics."""
        lang = language_for(inter, public=True)
        factory = EmbedFactory(inter.guild.id if inter.guild else None, lang)

        async with self._status_lock:
            uptime_seconds = HealthState.uptime()
            shard_total = self.bot.shard_count or max(1, len(getattr(self.bot, "shards", {})) or 1)
            best_latency, avg_latency, p95_latency, shard_latencies, loop_lag_ms = self._latency_snapshot()

            guild_count = len(self.bot.guilds)
            text_channels = sum(len(g.text_channels) for g in self.bot.guilds)
            voice_channels = sum(len(g.voice_channels) for g in self.bot.guilds)
            member_count = sum(g.member_count or 0 for g in self.bot.guilds)

            players, active_players, queued_tracks = self._lavalink_metrics()
            voice_connections = len(self.bot.voice_clients)

            cpu_percent, memory_mb = self._process_metrics()

            # Backend/service probes
            backends = await self._storage_lines(lang)

            embed = factory.primary(t("How the bot is running", lang))
            embed.set_footer(text=self._footer())

            shard_lines = [f"`#{sid}` {lat:.1f} ms" for sid, lat in shard_latencies] or ["`#1` –"]
            embed.add_field(
                name=t("Delay to Discord", lang),
                value=self._delay_text(best_latency, avg_latency, p95_latency, lang) + "\n" + "\n".join(shard_lines),
                inline=False,
            )

            embed.add_field(
                name=t("Online for", lang),
                value=f"`{self._format_duration(uptime_seconds)}`",
                inline=True,
            )
            embed.add_field(
                name=t("Voice channels", lang),
                value=f"`{voice_connections}`",
                inline=True,
            )
            embed.add_field(
                name="Shard",
                value=f"`{inter.guild.shard_id + 1 if inter.guild else '–'}/{shard_total}`",
                inline=True,
            )

            embed.add_field(
                name=t("Where I am", lang),
                value="\n".join(
                    [
                        t("Servers: {number}", lang, number=self._format_number(guild_count)),
                        t("Members: {number}", lang, number=self._format_number(member_count)),
                        t("Text channels: {number}", lang, number=self._format_number(text_channels)),
                        t("Voice channels: {number}", lang, number=self._format_number(voice_channels)),
                    ]
                ),
                inline=False,
            )

            embed.add_field(
                name=t("Music", lang),
                value=t("{playing} of {total} players active", lang, playing=active_players, total=players)
                + "\n"
                + tn("{count} song in the queues", "{count} songs in the queues", queued_tracks, lang),
                inline=True,
            )
            nodes = self._lavalink_nodes()
            if nodes:
                node_lines = [self._node_line(node, lang) for node in nodes]
                embed.add_field(name=t("Music servers", lang), value="\n".join(node_lines), inline=False)

            runtime_info = "\n".join(
                [
                    f"Python `{platform.python_version()}`",
                    f"discord.py `{discord.__version__}`",
                    f"`{platform.system()} {platform.release()}`",
                ]
            )
            embed.add_field(name=t("Runs on", lang), value=runtime_info, inline=True)

            process_lines = []
            if cpu_percent is not None:
                process_lines.append(f"CPU `{cpu_percent:.1f}%`")
            if memory_mb is not None:
                process_lines.append(f"RAM `{memory_mb:.1f} MB`")
            if process_lines:
                embed.add_field(name=t("Uses", lang), value="\n".join(process_lines), inline=True)
            if loop_lag_ms is not None:
                embed.add_field(name=t("Internal delay", lang), value=f"`{loop_lag_ms:.1f} ms`", inline=True)

            if backends:
                embed.add_field(name=t("Storage", lang), value="\n".join(backends), inline=False)

            await inter.response.send_message(view=card(embed))
