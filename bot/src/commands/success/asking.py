"""Ask for help and see what became of it."""

from __future__ import annotations

import discord
from discord import app_commands

from src.commands.success.checks import _format_timestamp, _status_label
from src.commands.success.common import MSG_UNAVAILABLE, _service
from src.commands.success.group import success
from src.utils.cards import card, plain
from src.utils.embeds import EmbedFactory
from src.utils.i18n import language_for, t
from src.utils.part import CommandPart


class SuccessAsking(CommandPart):
    """Ask for help and see what became of it."""

    @success.command(name="request", description="Send a request to the developer.")
    @app_commands.describe(
        contact="Email address or Discord name where we can reach you",
        summary="What it is about and by when you need it",
    )
    async def request(self, inter: discord.Interaction, contact: str, summary: str) -> None:
        lang = language_for(inter)
        if not await self._ensure_success_pod_plan(inter):
            return
        service = _service(self.bot)
        factory = EmbedFactory(inter.guild.id if inter.guild else None, lang)
        if not getattr(service, "enabled", False):
            await inter.response.send_message(
                view=plain(t(MSG_UNAVAILABLE, lang)),
                ephemeral=True,
            )
            return
        await inter.response.defer(ephemeral=True)
        result = await service.create_request(
            inter.guild.id if inter.guild else 0,
            guild_name=inter.guild.name if inter.guild else None,
            contact=contact,
            summary=summary,
            actor_id=inter.user.id if inter.user else None,
            actor_name=str(inter.user) if inter.user else None,
        )
        if not result:
            await inter.followup.send(
                view=plain(t("I couldn't send your request. Please try again later.", lang)),
                ephemeral=True,
            )
            return
        embed = factory.success(
            t("Request sent", lang),
            t("We usually reply within 2 working days. Request number: `{id}`", lang, id=result.get("id")),
        )
        await inter.followup.send(view=card(embed), ephemeral=True)
        self._log_action(
            inter,
            action="request",
            metadata={"contact": contact, "summaryLength": len(summary or "")},
        )

    @success.command(name="status", description="See how far your requests are.")
    async def status(self, inter: discord.Interaction) -> None:
        lang = language_for(inter)
        if not await self._ensure_success_pod_plan(inter):
            return
        service = _service(self.bot)
        factory = EmbedFactory(inter.guild.id if inter.guild else None, lang)
        if not getattr(service, "enabled", False):
            await inter.response.send_message(
                view=plain(t(MSG_UNAVAILABLE, lang)),
                ephemeral=True,
            )
            return
        await inter.response.defer(ephemeral=True)
        requests = await service.fetch_requests(inter.guild.id if inter.guild else 0, limit=3)
        embed = factory.primary(t("Your requests", lang))
        if not requests:
            embed.description = t("There are no requests yet. You can send one with `/success request`.", lang)
            await inter.followup.send(view=card(embed), ephemeral=True)
            self._log_action(inter, action="status_empty")
            return
        for request in requests[:2]:
            summary = str(request.get("summary") or t("Request", lang))
            summary_label = summary if len(summary) <= 80 else f"{summary[:77]}…"
            status_label = _status_label(request.get("status"), lang)
            timeline = request.get("timeline") or []
            lines = []
            for entry in timeline[-4:]:
                label = _status_label(entry.get("kind"), lang)
                when = _format_timestamp(entry.get("createdAt"))
                note = (entry.get("note") or "").strip()
                if note and len(note) > 80:
                    note = f"{note[:77]}…"
                actor = entry.get("actor")
                suffix = f" · {actor}" if actor else ""
                if note:
                    lines.append(f"{when} — **{label}** {note}{suffix}")
                else:
                    lines.append(f"{when} — **{label}**{suffix}")
            if request.get("assignedTo"):
                lines.append(t("In the hands of **{name}**", lang, name=request.get("assignedTo")))
            if request.get("scheduledFor"):
                lines.append(t("Next appointment: {time}", lang, time=_format_timestamp(request.get("scheduledFor"))))
            field_value = "\n".join(lines) or t("Nothing has happened yet.", lang)
            block = f"{t('Request number', lang)}: `{request.get('id')}`\n{field_value}"
            embed.add_field(
                name=f"{status_label} — {summary_label}",
                value=block[:1024],
                inline=False,
            )
        await inter.followup.send(view=card(embed), ephemeral=True)
        self._log_action(inter, action="status_view", metadata={"count": len(requests)})
