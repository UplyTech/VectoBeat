"""The command /botinfo."""

from __future__ import annotations

import datetime
import platform
import statistics

import discord
from discord import app_commands

from src.services.health_service import HealthState
from src.utils.cards import card
from src.utils.card_view import CardView
from src.utils.embeds import EmbedFactory
from src.utils.i18n import language_for, t
from src.utils.legal_links import WEBSITE_URL, add_legal_buttons
from src.utils.part import CommandPart


class About(CommandPart):
    """The command /botinfo."""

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
        view = CardView()
        website_url = WEBSITE_URL
        invite_url = (
            f"https://discord.com/api/oauth2/authorize?client_id={app_info.id}"
            "&permissions=274914724864&scope=bot%20applications.commands%20identify"
        )
        view.add_item(discord.ui.Button(style=discord.ButtonStyle.link, url=website_url, label=t("Website", lang)))
        view.add_item(discord.ui.Button(style=discord.ButtonStyle.link, url=invite_url, label=t("Invite the bot", lang)))
        add_legal_buttons(view, lang)
        await inter.response.send_message(view=card(embed, view))
