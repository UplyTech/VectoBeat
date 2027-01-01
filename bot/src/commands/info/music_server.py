"""The command /lavalink."""

from __future__ import annotations

import discord
from discord import app_commands

from src.utils.cards import card
from src.utils.embeds import EmbedFactory
from src.utils.i18n import language_for, t, tn
from src.utils.part import CommandPart


class MusicServer(CommandPart):
    """The command /lavalink."""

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
            await inter.response.send_message(view=card(warning_embed), ephemeral=True)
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

        await inter.response.send_message(view=card(embed))
