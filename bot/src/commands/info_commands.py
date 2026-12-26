"""Diagnostic slash commands used to monitor the bot at runtime."""

from __future__ import annotations

import asyncio
import datetime
import os
import platform
import statistics
import time
from typing import Any, Optional, Tuple

import discord
from discord import app_commands
from discord.ext import commands

from src.services.health_service import HealthState
from src.utils.embeds import EmbedFactory
from src.utils.i18n import language_for, mark, t, tn
from src.utils.permissions import permission_label, permission_lines
from src.configs.settings import VERSION

try:  # Optional dependency for richer process metrics
    import psutil  # type: ignore
except ImportError:  # pragma: no cover - psutil not installed
    psutil = None

MSG_GUILD_ONLY = mark("This command only works on a server.")

VERIFICATION_LABELS = {
    "none": mark("None"),
    "low": mark("Low"),
    "medium": mark("Medium"),
    "high": mark("High"),
    "highest": mark("Highest"),
}
AGE_LABELS = {
    "default": mark("Not rated"),
    "explicit": mark("Explicit"),
    "safe": mark("Safe"),
    "age_restricted": mark("Adults only"),
}
# Discord reports many more internal features, these are the ones people know.
FEATURE_LABELS = {
    "ANIMATED_BANNER": mark("Animated banner"),
    "ANIMATED_ICON": mark("Animated icon"),
    "BANNER": mark("Banner"),
    "COMMUNITY": mark("Community"),
    "DISCOVERABLE": mark("Listed in server discovery"),
    "FEATURES_HUB": mark("Student hub"),
    "INVITE_SPLASH": mark("Invite background"),
    "MEMBER_VERIFICATION_GATE_ENABLED": mark("Rules screening"),
    "NEWS": mark("Announcement channels"),
    "PARTNERED": mark("Discord partner"),
    "PREVIEW_ENABLED": mark("Preview"),
    "PRIVATE_THREADS": mark("Private threads"),
    "ROLE_ICONS": mark("Role icons"),
    "TICKETED_EVENTS_ENABLED": mark("Events with tickets"),
    "VANITY_URL": mark("Own invite link"),
    "VERIFIED": mark("Verified"),
    "VIP_REGIONS": mark("Better voice quality"),
}


class InfoCommands(commands.Cog):
    """Diagnostic commands for VectoBeat."""

    def __init__(self, bot: commands.Bot):
        from typing import cast, Any
        from src.main import VectoBeat
        self.bot: VectoBeat = cast(Any, bot)
        self._status_lock = asyncio.Lock()

    # ------------------------------------------------------------------ helpers
    @staticmethod
    def _format_duration(seconds: float) -> str:
        """Convert seconds into a human friendly ``Xd Xh Xm Xs`` string."""
        seconds = int(seconds)
        days, rem = divmod(seconds, 86400)
        hours, rem = divmod(rem, 3600)
        minutes, secs = divmod(rem, 60)
        fragments = []
        if days:
            fragments.append(f"{days}d")
        if days or hours:
            fragments.append(f"{hours}h")
        fragments.append(f"{minutes}m")
        fragments.append(f"{secs}s")
        return " ".join(fragments)

    @staticmethod
    def _format_number(value: int) -> str:
        """Return a formatted integer with thin-space group separators."""
        return f"{value:,}".replace(",", "\u2009")  # thin space separators

    @staticmethod
    def _process_metrics() -> Tuple[Optional[float], Optional[float]]:
        """Return a tuple of (cpu_percent, memory_mb)."""
        if psutil:
            proc = psutil.Process(os.getpid())
            with proc.oneshot():
                cpu_percent = proc.cpu_percent(interval=0.0)
                mem_mb = proc.memory_full_info().uss / (1024**2)
            return cpu_percent, mem_mb
        try:  # pragma: no cover - platform specific fallback
            import resource  # type: ignore
            usage = resource.getrusage(resource.RUSAGE_SELF)  # type: ignore
            mem_mb = usage.ru_maxrss / 1024
            return None, mem_mb
        except Exception:
            return None, None

    def _lavalink_metrics(self) -> Tuple[int, int, int]:
        """Return Lavalink metrics (players, active players, queued tracks)."""
        lavalink = getattr(self.bot, "lavalink", None)
        if not lavalink:
            return 0, 0, 0
        players = list(lavalink.player_manager.players.values())
        total_players = len(players)
        active_players = sum(1 for p in players if p.is_playing)
        queued_tracks = sum(len(getattr(p, "queue", [])) for p in players)
        return total_players, active_players, queued_tracks

    def _lavalink_nodes(self) -> list[dict[str, Any]]:
        """Return a list of node statistics dictionaries."""
        lavalink = getattr(self.bot, "lavalink", None)
        if not lavalink:
            return []

        def _stat(source: Any, key: str, default: Any = None) -> Any:
            if source is None:
                return default
            if isinstance(source, dict):
                return source.get(key, default)
            return getattr(source, key, default)

        nodes = []
        for node in lavalink.node_manager.nodes:
            stats = node.stats
            rest = getattr(node, "rest", None)
            raw_uri = getattr(rest, "uri", None)
            endpoint = getattr(raw_uri, "geturl", None)
            endpoint_str = endpoint() if callable(endpoint) else str(raw_uri or "")
            # Derive SSL flag from URI scheme with fallback to node.ssl.
            ssl_flag = bool(getattr(node, "ssl", False))
            if endpoint_str:
                lowered = str(endpoint_str).lower()
                if lowered.startswith("https://"):
                    ssl_flag = True
                elif lowered.startswith("http://"):
                    ssl_flag = False

            cpu_stats = _stat(stats, "cpu")
            mem_stats = _stat(stats, "memory")
            nodes.append(
                {
                    "name": node.name,
                    "region": node.region,
                    "endpoint": endpoint_str or "–",
                    "ssl": ssl_flag,
                    "players": getattr(stats, "players", 0),
                    "playing": getattr(stats, "playing_players", 0),
                    "uptime_ms": _stat(stats, "uptime"),
                    "cpu_system": _stat(cpu_stats, "system_load"),
                    "cpu_lavalink": _stat(cpu_stats, "lavalink_load"),
                    "cpu_cores": _stat(cpu_stats, "cores"),
                    "memory_used": _stat(mem_stats, "used"),
                    "memory_allocated": _stat(mem_stats, "allocated"),
                    "memory_free": _stat(mem_stats, "free"),
                    "memory_reservable": _stat(mem_stats, "reservable"),
                    "frames": _stat(_stat(stats, "frame_stats"), "sent"),
                    "deficit": _stat(_stat(stats, "frame_stats"), "deficit"),
                    "nulled": _stat(_stat(stats, "frame_stats"), "nulled"),
                    "penalties": getattr(stats, "penalty_total", None),
                }
            )
        return nodes

    async def _timed_ping(self, label: str, coro: asyncio.Future, timeout: float = 1.5) -> Tuple[str, Optional[float], bool]:
        """Run a coroutine with a timeout and measure duration in ms."""
        start = time.perf_counter()
        try:
            await asyncio.wait_for(coro, timeout=timeout)
            duration = (time.perf_counter() - start) * 1000
            return label, duration, True
        except Exception:
            return label, None, False

    @staticmethod
    def _format_bytes(num: Optional[int]) -> str:
        """Format a byte value into a human readable string."""
        if num is None:
            return "–"
        num_f = float(num)
        step_unit = 1024
        for unit in ["B", "KB", "MB", "GB", "TB"]:
            if num_f < step_unit:
                return f"{num_f:.1f} {unit}"
            num_f /= step_unit
        return f"{num_f:.1f} PB"

    @staticmethod
    def _format_datetime(dt: Optional[datetime.datetime]) -> str:
        """Format a datetime value using Discord relative timestamps."""
        if not dt:
            return "–"
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=datetime.timezone.utc)
        return f"{discord.utils.format_dt(dt, style='F')} ({discord.utils.format_dt(dt, style='R')})"

    @staticmethod
    def _label(labels: dict[str, str], value: Any, lang: str) -> str:
        """Translate a level that Discord reports, such as ``guild.verification_level``."""
        name = getattr(value, "name", None)
        return t(labels[name], lang) if name in labels else "–"

    @staticmethod
    def _bool_icon(value: bool) -> str:
        """Return a checkmark or cross emoji for boolean values."""
        return "✅" if value else "❌"

    def _latency_snapshot(self) -> Tuple[float, float, float, list[Tuple[int, float]], Optional[float]]:
        """Return best/avg/p95, per-shard latencies (ms) and loop lag if available."""
        monitor = getattr(self.bot, "latency_monitor", None)
        if monitor:
            snap = monitor.snapshot()
            shard_pairs = sorted((sid, round(lat, 2)) for sid, lat in snap.shards.items())
            return snap.best, snap.average, snap.p95, shard_pairs, snap.loop_lag_ms

        shard_pairs = [(sid, round(lat * 1000, 2)) for sid, lat in getattr(self.bot, "latencies", [])]
        latency_values = [lat for _, lat in shard_pairs] or [round(self.bot.latency * 1000, 2)]
        gateway_best = min(latency_values)
        gateway_avg = statistics.mean(latency_values)
        gateway_p95 = sorted(latency_values)[max(0, int(0.95 * (len(latency_values) - 1)))]
        return gateway_best, gateway_avg, gateway_p95, shard_pairs, None

    @staticmethod
    def _format_owner(app_info: discord.AppInfo, lang: str) -> str:
        """Return a human-friendly owner/team label for the application."""
        team = getattr(app_info, "team", None)
        if team:
            team_name = getattr(team, "name", None) or f"Team {team.id}"
            owner_member = next(
                (member for member in getattr(team, "members", []) if getattr(member, "id", None) == getattr(team, "owner_id", None)),
                None,
            )
            owner_user = getattr(owner_member, "user", None) if owner_member else None
            owner_display = (
                getattr(owner_user, "global_name", None)
                or getattr(owner_user, "display_name", None)
                or getattr(owner_user, "name", None)
                or getattr(owner_member, "name", None)
            )
            return f"{team_name} ({owner_display})" if owner_display else team_name

        owner = getattr(app_info, "owner", None)
        if owner:
            return getattr(owner, "global_name", None) or getattr(owner, "display_name", None) or getattr(owner, "name", None) or str(owner)
        return t("Unknown", lang)

    def _footer(self) -> str:
        return f"VectoBeat v{VERSION} | {self.bot.user.name if self.bot.user else 'Bot'}"

    @staticmethod
    def _delay_text(best: float, average: float, p95: float, lang: str) -> str:
        return t(
            "Fastest {best} ms • average {average} ms • 95% are below {p95} ms",
            lang,
            best=f"{best:.1f}",
            average=f"{average:.1f}",
            p95=f"{p95:.1f}",
        )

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

        await inter.response.send_message(embed=embed)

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
            playlist_service = getattr(self.bot, "playlist_service", None)
            autoplay_service = getattr(self.bot, "autoplay_service", None)
            backends: list[str] = []
            backend_tasks = []
            if playlist_service and hasattr(playlist_service, "ping"):
                backend_tasks.append(asyncio.create_task(self._timed_ping(t("Playlists", lang), playlist_service.ping())))
            if autoplay_service and hasattr(autoplay_service, "ping"):
                backend_tasks.append(asyncio.create_task(self._timed_ping(t("Autoplay", lang), autoplay_service.ping())))
            if backend_tasks:
                done, pending = await asyncio.wait(backend_tasks, timeout=0.75)
                for task in pending:
                    task.cancel()
                for task in done:
                    try:
                        label, duration, ok = task.result()
                    except Exception:
                        continue
                    if ok and duration is not None:
                        backends.append(f"✅ {label} `{duration:.1f} ms`")
                    else:
                        backends.append(f"⚠️ {label}: {t('no answer', lang)}")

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
                node_lines = []
                for node in nodes:
                    cpu_sys = node.get("cpu_system") or 0.0
                    cpu_ll = node.get("cpu_lavalink") or 0.0
                    mem_used = node.get("memory_used")
                    mem_alloc = node.get("memory_allocated")
                    playing = node.get("playing") or 0
                    players_count = node.get("players") or 0
                    active = t("{playing} of {total} players active", lang, playing=playing, total=players_count)
                    memory = t(
                        "Memory: {used} of {total}",
                        lang,
                        used=self._format_bytes(mem_used),
                        total=self._format_bytes(mem_alloc),
                    )
                    node_lines.append(
                        f"{node['name']} (`{node['region']}`) — {active} | "
                        f"CPU: {cpu_ll*100:.1f}% Lavalink / {cpu_sys*100:.1f}% System | {memory}"
                    )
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

            await inter.response.send_message(embed=embed)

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
        await inter.response.send_message(embed=embed, ephemeral=True)

    @app_commands.command(name="botinfo", description="Show who runs the bot and where it is used.")
    async def botinfo(self, inter: discord.Interaction) -> None:
        """Present application metadata, reach and runtime environment information."""
        lang = language_for(inter, public=True)
        factory = EmbedFactory(inter.guild.id if inter.guild else None, lang)
        app_info = await self.bot.application_info()
        owner_label = self._format_owner(app_info, lang)
        guild_count = len(self.bot.guilds)
        total_members = sum(g.member_count or 0 for g in self.bot.guilds)
        if inter.guild:
            unique_users = len({member.id for member in inter.guild.members})
        else:
            seen_users: set[int] = set()
            for guild in self.bot.guilds:
                seen_users.update(member.id for member in guild.members)
            unique_users = len(seen_users)
        cpu_percent, memory_mb = self._process_metrics()
        shard_total = self.bot.shard_count or max(1, len(getattr(self.bot, "shards", {})) or 1)
        shard_latencies = [(sid, round(lat * 1000, 2)) for sid, lat in getattr(self.bot, "latencies", [])]
        latency_values = [lat for _, lat in shard_latencies] or [round(self.bot.latency * 1000, 2)]
        gateway_avg = statistics.mean(latency_values)
        gateway_best = min(latency_values)
        uptime_seconds = HealthState.uptime()
        lifetime_percent = HealthState.uptime_percent()
        first_seen = datetime.datetime.fromtimestamp(HealthState.first_seen, tz=datetime.timezone.utc)

        embed = factory.primary(t("About the bot", lang))
        embed.add_field(name=t("Name", lang), value=f"`{app_info.name}`", inline=True)
        if owner_label:
            embed.add_field(name=t("Run by", lang), value=owner_label, inline=True)
        embed.add_field(name=t("Commands", lang), value=f"`{len(self.bot.tree.get_commands())}`", inline=True)
        reach_lines = [
            t("Servers: {number}", lang, number=self._format_number(guild_count)),
            t("Members: {number}", lang, number=self._format_number(total_members)),
            t("Different people: {number}", lang, number=self._format_number(unique_users)),
        ]
        embed.add_field(name=t("Where I am", lang), value="\n".join(reach_lines), inline=False)
        embed.add_field(
            name=t("Delay to Discord", lang),
            value=t(
                "Fastest {best} ms • average {average} ms",
                lang,
                best=f"{gateway_best:.1f}",
                average=f"{gateway_avg:.1f}",
            )
            + f"\nShards: {shard_total}",
            inline=True,
        )
        embed.add_field(
            name=t("Online for", lang),
            value="\n".join(
                [
                    f"`{self._format_duration(uptime_seconds)}`",
                    t(
                        "{percent}% of the time, first start {time}",
                        lang,
                        percent=f"{lifetime_percent:.2f}",
                        time=discord.utils.format_dt(first_seen, style="R"),
                    ),
                ]
            ),
            inline=True,
        )
        runtime_meta = "\n".join(
            [
                f"Python `{platform.python_version()}`",
                f"discord.py `{discord.__version__}`",
                f"`{platform.system()} {platform.release()}`",
            ]
        )
        embed.add_field(name=t("Runs on", lang), value=runtime_meta, inline=True)
        if cpu_percent is not None or memory_mb is not None:
            process_lines = []
            if cpu_percent is not None:
                process_lines.append(f"CPU `{cpu_percent:.1f}%`")
            if memory_mb is not None:
                process_lines.append(f"RAM `{memory_mb:.1f} MB`")
            embed.add_field(name=t("Uses", lang), value="\n".join(process_lines), inline=True)

        if factory.theme.thumbnail_url:
            embed.set_thumbnail(url=factory.theme.thumbnail_url)
        view = discord.ui.View()
        website_url = "https://vectobeat.uplytech.de"
        invite_url = (
            f"https://discord.com/api/oauth2/authorize?client_id={app_info.id}"
            "&permissions=36768832&scope=bot%20applications.commands%20identify"
        )
        view.add_item(discord.ui.Button(style=discord.ButtonStyle.link, url=website_url, label=t("Website", lang)))
        view.add_item(discord.ui.Button(style=discord.ButtonStyle.link, url=invite_url, label=t("Invite the bot", lang)))
        await inter.response.send_message(embed=embed, view=view)

    @app_commands.command(name="guildinfo", description="Show details about this server.")
    @app_commands.checks.has_permissions(manage_guild=True)
    async def guildinfo(self, inter: discord.Interaction) -> None:
        """Show information about the guild the command is run in."""
        if not inter.guild:
            await inter.response.send_message(t(MSG_GUILD_ONLY, language_for(inter)), ephemeral=True)
            return

        guild = inter.guild
        lang = language_for(inter, public=True)
        factory = EmbedFactory(guild.id, lang)
        embed = factory.primary(guild.name)
        embed.description = t("Created {time}", lang, time=self._format_datetime(guild.created_at))

        owner = guild.owner or (await self.bot.fetch_user(guild.owner_id) if guild.owner_id else None)
        owner_value = getattr(owner, "name", t("Unknown", lang)) + f" (`||{getattr(owner, 'id', '–')}||`)"
        embed.add_field(name=t("Owner", lang), value=owner_value, inline=True)

        total_members = guild.member_count or len(guild.members) or 0
        embed.add_field(name=t("Members", lang), value=f"`{total_members}`", inline=True)

        bot_count = sum(1 for member in guild.members if getattr(member, "bot", False)) if guild.members else 0
        human_count = max(total_members - bot_count, 0)
        embed.add_field(name=t("People / bots", lang), value=f"`{human_count}` / `{bot_count}`", inline=True)

        embed.add_field(
            name=t("Channels", lang),
            value="\n".join(
                [
                    t("Text channels: {number}", lang, number=len(guild.text_channels)),
                    t("Voice channels: {number}", lang, number=len(guild.voice_channels)),
                    t("Stage channels: {number}", lang, number=len(guild.stage_channels)),
                ]
            ),
            inline=True,
        )
        sorted_roles = sorted(guild.roles, key=lambda role: role.position, reverse=True)
        top_roles = [role.mention for role in sorted_roles if role != guild.default_role][:5]
        top_roles_display = ", ".join(top_roles) if top_roles else "–"
        embed.add_field(
            name=t("Roles", lang),
            value=t("{number} in total, at the top: {roles}", lang, number=len(guild.roles), roles=top_roles_display),
            inline=True,
        )

        boosts = guild.premium_subscription_count or 0
        boost_tier = getattr(guild, "premium_tier", None)
        embed.add_field(
            name=t("Boosts", lang),
            value=t("{number} • level {level}", lang, number=boosts, level=boost_tier),
            inline=True,
        )

        verification = getattr(guild, "verification_level", None)
        nsfw_level = getattr(guild, "nsfw_level", None)
        locale = getattr(guild, "preferred_locale", "–")
        embed.add_field(
            name=t("Safety", lang),
            value="\n".join(
                [
                    t("Verification: {level}", lang, level=self._label(VERIFICATION_LABELS, verification, lang)),
                    t("Age rating: {level}", lang, level=self._label(AGE_LABELS, nsfw_level, lang)),
                    t("Language: {locale}", lang, locale=locale),
                ]
            ),
            inline=True,
        )

        afk_channel = guild.afk_channel.mention if guild.afk_channel else "–"
        afk_timeout = f"{guild.afk_timeout} s" if guild.afk_timeout else "–"
        system_channel = guild.system_channel.mention if guild.system_channel else "–"
        widget_status = t("✅ On", lang) if guild.widget_enabled else t("❌ Off", lang)
        embed.add_field(
            name=t("Special channels", lang),
            value="\n".join(
                [
                    t("Inactive people: {channel} (after {time})", lang, channel=afk_channel, time=afk_timeout),
                    t("Messages from Discord: {channel}", lang, channel=system_channel),
                    f"Widget: {widget_status}",
                ]
            ),
            inline=True,
        )

        emojis_count = len(guild.emojis)
        stickers_count = len(guild.stickers)
        embed.add_field(
            name=t("Emojis and stickers", lang),
            value=f"{emojis_count} / {stickers_count}",
            inline=True,
        )

        known = [t(FEATURE_LABELS[feature], lang) for feature in sorted(guild.features) if feature in FEATURE_LABELS]
        features = ", ".join(known) or "–"
        embed.add_field(name=t("Extras of this server", lang), value=features, inline=False)

        if guild.icon:
            embed.set_thumbnail(url=guild.icon.url)

        view = discord.ui.View()
        if guild.icon:
            view.add_item(discord.ui.Button(style=discord.ButtonStyle.link, url=guild.icon.url, label=t("Icon", lang)))
        if guild.banner:
            view.add_item(discord.ui.Button(style=discord.ButtonStyle.link, url=guild.banner.url, label=t("Banner", lang)))
        if guild.splash:
            view.add_item(discord.ui.Button(style=discord.ButtonStyle.link, url=guild.splash.url, label=t("Invite background", lang)))
        if guild.vanity_url_code:
            vanity_url = f"https://discord.gg/{guild.vanity_url_code}"
            view.add_item(discord.ui.Button(style=discord.ButtonStyle.link, url=vanity_url, label=t("Own invite link", lang)))

        await inter.response.send_message(embed=embed, view=view)

    @app_commands.command(name="lavalink", description="Show how the music servers are doing.")
    async def lavalink(self, inter: discord.Interaction) -> None:
        """Display per-node Lavalink metrics such as CPU and memory usage."""
        lang = language_for(inter, public=True)
        factory = EmbedFactory(inter.guild.id if inter.guild else None, lang)
        nodes = self._lavalink_nodes()
        if not nodes:
            lang = language_for(inter)
            warning_embed = EmbedFactory(inter.guild.id if inter.guild else None, lang).warning(
                t("I'm not connected to any music server right now.", lang)
            )
            await inter.response.send_message(embed=warning_embed, ephemeral=True)
            return

        embed = factory.primary(t("Music servers", lang))
        for node in nodes:
            cpu_ll = node.get("cpu_lavalink")
            cpu_sys = node.get("cpu_system")
            loads = [(cpu_ll, "Lavalink"), (cpu_sys, "System")]
            cpu_line = "CPU: " + (" / ".join(f"{load * 100:.1f}% {name}" for load, name in loads if load is not None) or "–")
            if node.get("cpu_cores") is not None:
                cpu_line += " • " + tn("{count} core", "{count} cores", node["cpu_cores"], lang)
            memory_line = t(
                "Memory: {used} of {total}",
                lang,
                used=self._format_bytes(node["memory_used"]),
                total=self._format_bytes(node["memory_allocated"]),
            )
            mem_free = node.get("memory_free")
            mem_res = node.get("memory_reservable")
            if mem_free is not None or mem_res is not None:
                memory_line += "\n" + t(
                    "Free: {free} • at most {limit}",
                    lang,
                    free=self._format_bytes(mem_free),
                    limit=self._format_bytes(mem_res),
                )

            uptime_line = ""
            if node.get("uptime_ms") is not None:
                uptime_line = t("Online for {time}", lang, time=self._format_duration(node["uptime_ms"] / 1000))

            ssl_icon = self._bool_icon(bool(node["ssl"]))
            endpoint_line = f"{t('Address', lang)}: `||{node['endpoint']}||` (SSL {ssl_icon})"

            lines = [
                t("Region: {region}", lang, region=node["region"]),
                endpoint_line,
                t("{playing} of {total} players active", lang, playing=node["playing"], total=node["players"]),
                cpu_line,
                memory_line,
            ]
            if uptime_line:
                lines.append(uptime_line)

            if node["frames"] is not None:
                lines.append(
                    t(
                        "Audio packets: {sent} sent, {missing} missing, {empty} empty",
                        lang,
                        sent=node["frames"],
                        missing=node["deficit"],
                        empty=node["nulled"],
                    )
                )
            if node.get("penalties") is not None:
                lines.append(t("Load score: {score}", lang, score=node["penalties"]))
            embed.add_field(name=node["name"], value="\n".join(lines), inline=False)

        await inter.response.send_message(embed=embed)

    @app_commands.command(name="permissions", description="Show what I may do in this channel and what is missing.")
    async def permissions(self, inter: discord.Interaction) -> None:
        """Display the bot's effective permissions for the current channel."""
        lang = language_for(inter)
        if not inter.guild or not isinstance(inter.channel, discord.abc.GuildChannel):
            await inter.response.send_message(t("This command only works in a channel on a server.", lang), ephemeral=True)
            return

        guild = inter.guild
        me = guild.me or guild.get_member(self.bot.user.id)  # type: ignore
        if not me:
            await inter.response.send_message(
                t("I couldn't check my permissions on this server. Please try again.", lang), ephemeral=True
            )
            return

        perms = inter.channel.permissions_for(me)
        factory = EmbedFactory(guild.id, lang)
        embed = factory.primary(t("My permissions in {channel}", lang, channel=inter.channel.name))

        recommended = (
            "view_channel",
            "send_messages",
            "embed_links",
            "attach_files",
            "add_reactions",
            "use_external_emojis",
            "read_message_history",
            "use_slash_commands",
        )
        voice = ("connect", "speak", "use_voice_activation", "stream", "priority_speaker")
        moderation = ("manage_messages", "move_members", "mute_members", "deafen_members")
        elevated = ("administrator", "manage_guild", "manage_roles")
        missing = [permission_label(name, lang) for name in recommended if not getattr(perms, name, False)]
        guild_perms = guild.me.guild_permissions  # type: ignore

        embed.add_field(name=t("Channel", lang), value=permission_lines(perms, recommended, lang), inline=False)
        embed.add_field(name=t("Voice", lang), value=permission_lines(perms, voice, lang), inline=True)
        embed.add_field(name=t("Moderation", lang), value=permission_lines(perms, moderation, lang), inline=True)
        embed.add_field(name=t("Whole server", lang), value=permission_lines(guild_perms, elevated, lang), inline=False)

        if missing:
            embed.add_field(name=t("Missing", lang), value=", ".join(missing), inline=False)
        embed.add_field(name=t("Permission number", lang), value=f"`{me.guild_permissions.value}`", inline=True)

        bot_id = self.bot.user.id if self.bot.user else 0
        invite_url = (
            f"https://discord.com/api/oauth2/authorize?client_id={bot_id}"
            "&permissions=36768832&scope=bot%20applications.commands%20identify"
        )
        view = discord.ui.View()
        view.add_item(discord.ui.Button(style=discord.ButtonStyle.link, url=invite_url, label=t("Invite again with all permissions", lang)))
        view.add_item(
            discord.ui.Button(
                style=discord.ButtonStyle.link,
                url="https://support.discord.com/hc/en-us/articles/206029707-Setting-Up-Permissions-FAQ",
                label=t("Help with permissions", lang),
            )
        )

        await inter.response.send_message(embed=embed, view=view, ephemeral=True)


async def setup(bot: commands.Bot) -> None:
    await bot.add_cog(InfoCommands(bot))
