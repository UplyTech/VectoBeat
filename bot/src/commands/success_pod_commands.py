"""Slash commands for coordinating the Enterprise success pod lifecycle."""

from __future__ import annotations

import datetime as dt
from typing import Any, Dict, Optional, TYPE_CHECKING

import discord
from discord import app_commands
from discord.ext import commands

from src.utils.cards import card, plain
from src.utils.command_info import about
from src.utils.embeds import EmbedFactory
from src.utils.i18n import language_for, mark, t
from src.utils.security import SensitiveScope, has_scope, log_sensitive_action

if TYPE_CHECKING:
    from src.services.success_pod_service import SuccessPodService
    from src.services.scale_contact_service import ScaleContactService

MSG_UNAVAILABLE = mark("I can't reach your support team right now. Please try again later.")
MSG_TEAM_ONLY = mark("Only our team can do this.")
MSG_NOT_CHANGED = mark("I couldn't change this request. Please check the number.")
STATUS_LABELS = {
    "submitted": mark("Sent"),
    "acknowledged": mark("Confirmed"),
    "scheduled": mark("Appointment set"),
    "resolved": mark("Done"),
}


def _service(bot: commands.Bot) -> SuccessPodService:
    svc = getattr(bot, "success_pod", None)
    if not svc:
        raise RuntimeError("Success pod service not configured.")
    return svc


def _contact_service(bot: commands.Bot) -> ScaleContactService:
    svc = getattr(bot, "scale_contacts", None)
    if not svc:
        raise RuntimeError("Account contact service not configured.")
    return svc


def _status_label(value: Optional[str], lang: str) -> str:
    return t(STATUS_LABELS.get((value or "").lower(), STATUS_LABELS["submitted"]), lang)


def _format_timestamp(value: Optional[str]) -> str:
    """Return a Discord timestamp, which every reader sees in their own language and time zone."""
    if not value:
        return "–"
    try:
        parsed = dt.datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return value
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=dt.timezone.utc)
    return discord.utils.format_dt(parsed, style="f")


class SuccessPodCommands(commands.Cog):
    """Expose commands for Enterprise customers + staff to track success pod work."""

    help_area = mark("Requests")
    help_place = 170

    def __init__(self, bot: commands.Bot) -> None:
        self.bot = bot

    success = app_commands.Group(
        name="success",
        description="Send requests to the developer, part of the Enterprise plan.",
        guild_only=True,
    )

    async def _ensure_success_pod_plan(self, inter: discord.Interaction) -> bool:
        lang = language_for(inter)
        if not inter.guild:
            await inter.response.send_message(view=plain(t("This command only works on a server.", lang)), ephemeral=True)
            return False
        settings = getattr(self.bot, "server_settings", None)
        if not settings:
            return True
        try:
            tier = await settings.tier(inter.guild.id)
        except Exception:
            tier = "free"
        if tier.lower() != "enterprise":
            await inter.response.send_message(
                view=plain(t("Requests to the developer are part of the **Enterprise** plan.", lang)),
                ephemeral=True,
            )
            return False
        return True

    def _is_staff(self, inter: discord.Interaction) -> bool:
        return has_scope(inter.user, SensitiveScope.SUCCESS_POD)

    def _log_action(self, inter: discord.Interaction, action: str, metadata: Optional[Dict[str, Any]] = None) -> None:
        log_sensitive_action(
            self.bot,
            scope=SensitiveScope.SUCCESS_POD,
            action=action,
            guild=inter.guild,
            user=inter.user,
            metadata=metadata,
        )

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

    @success.command(name="contact", description="Show your contact person and how to reach them.")
    async def contact(self, inter: discord.Interaction) -> None:
        lang = language_for(inter)
        if not await self._ensure_success_pod_plan(inter):
            return
        service = _contact_service(self.bot)
        factory = EmbedFactory(inter.guild.id if inter.guild else None, lang)
        if not getattr(service, "enabled", False):
            await inter.response.send_message(view=plain(t(MSG_UNAVAILABLE, lang)), ephemeral=True)
            return
        await inter.response.defer(ephemeral=True)
        contact = await service.fetch_contact(inter.guild.id if inter.guild else 0)
        if not contact:
            embed = factory.warning(
                t("No contact person yet", lang),
                t("Your requests reach the developer with `/success request`.", lang),
            )
            await inter.followup.send(view=card(embed), ephemeral=True)
            self._log_action(inter, action="contact_missing")
            return
        lines = []
        if contact.get("managerName"):
            lines.append(t("Contact person: **{name}**", lang, name=contact["managerName"]))
        if contact.get("managerEmail"):
            lines.append(t("Email: `{email}`", lang, email=contact["managerEmail"]))
        if contact.get("managerDiscord"):
            lines.append(f"Discord: `{contact['managerDiscord']}`")
        if contact.get("escalationChannel"):
            lines.append(t("If it is urgent: {channel}", lang, channel=contact["escalationChannel"]))
        if contact.get("escalationNotes"):
            lines.append(contact["escalationNotes"])
        description = "\n".join(lines) or t("Your requests reach the developer with `/success request`.", lang)
        embed = factory.primary(t("Your contact person", lang), description[:4000])
        await inter.followup.send(view=card(embed), ephemeral=True)
        self._log_action(inter, action="contact_view")

    @success.command(name="acknowledge", description="Team only: confirm a request.",
                     extras=about(staff=True))
    @app_commands.describe(
        request_id="Number of the request, see /success status",
        note="A note that the customer sees",
        assigned_to="Who takes care of it",
        assigned_contact="How to reach this person",
    )
    async def acknowledge(
        self,
        inter: discord.Interaction,
        request_id: str,
        note: Optional[str] = None,
        assigned_to: Optional[str] = None,
        assigned_contact: Optional[str] = None,
    ) -> None:
        lang = language_for(inter)
        if not self._is_staff(inter):
            await inter.response.send_message(view=plain(t(MSG_TEAM_ONLY, lang)), ephemeral=True)
            return
        service = _service(self.bot)
        if not getattr(service, "enabled", False):
            await inter.response.send_message(view=plain(t(MSG_UNAVAILABLE, lang)), ephemeral=True)
            return
        await inter.response.defer(ephemeral=True)
        result = await service.acknowledge_request(
            inter.guild.id if inter.guild else 0,
            request_id,
            actor_id=inter.user.id if inter.user else 0,
            actor_name=str(inter.user),
            note=note,
            assigned_to=assigned_to,
            assigned_contact=assigned_contact,
        )
        factory = EmbedFactory(inter.guild.id if inter.guild else None, lang)
        if not result:
            await inter.followup.send(view=plain(t(MSG_NOT_CHANGED, lang)), ephemeral=True)
            return
        embed = factory.success(t("Request confirmed", lang), f"`{request_id}`")
        await inter.followup.send(view=card(embed), ephemeral=True)
        self._log_action(
            inter,
            action="acknowledge",
            metadata={"requestId": request_id, "assignedTo": assigned_to},
        )

    @success.command(name="schedule", description="Team only: set an appointment for a request.",
                     extras=about(staff=True))
    @app_commands.describe(
        request_id="Number of the request, see /success status",
        scheduled_for="Date and time, for example 2027-05-12T14:30Z",
        note="A note that the customer sees",
        assigned_to="Who takes care of it",
        assigned_contact="How to reach this person",
    )
    async def schedule(
        self,
        inter: discord.Interaction,
        request_id: str,
        scheduled_for: str,
        note: Optional[str] = None,
        assigned_to: Optional[str] = None,
        assigned_contact: Optional[str] = None,
    ) -> None:
        lang = language_for(inter)
        if not self._is_staff(inter):
            await inter.response.send_message(view=plain(t(MSG_TEAM_ONLY, lang)), ephemeral=True)
            return
        parsed = self._parse_iso_timestamp(scheduled_for)
        if not parsed:
            await inter.response.send_message(
                view=plain(t("Please write the date like this: `2027-05-12T14:30Z`.", lang)),
                ephemeral=True,
            )
            return
        service = _service(self.bot)
        if not getattr(service, "enabled", False):
            await inter.response.send_message(view=plain(t(MSG_UNAVAILABLE, lang)), ephemeral=True)
            return
        await inter.response.defer(ephemeral=True)
        result = await service.schedule_request(
            inter.guild.id if inter.guild else 0,
            request_id,
            actor_id=inter.user.id if inter.user else 0,
            actor_name=str(inter.user),
            scheduled_for=parsed,
            note=note,
            assigned_to=assigned_to,
            assigned_contact=assigned_contact,
        )
        factory = EmbedFactory(inter.guild.id if inter.guild else None, lang)
        if not result:
            await inter.followup.send(view=plain(t(MSG_NOT_CHANGED, lang)), ephemeral=True)
            return
        embed = factory.success(
            t("Appointment set", lang),
            f"`{request_id}` — {_format_timestamp(parsed)}",
        )
        await inter.followup.send(view=card(embed), ephemeral=True)
        self._log_action(
            inter,
            action="schedule",
            metadata={"requestId": request_id, "scheduledFor": parsed, "assignedTo": assigned_to},
        )

    @success.command(name="resolve", description="Team only: mark a request as done.",
                     extras=about(staff=True))
    @app_commands.describe(
        request_id="Number of the request, see /success status",
        note="How it was solved, the customer sees this",
    )
    async def resolve(self, inter: discord.Interaction, request_id: str, note: str) -> None:
        lang = language_for(inter)
        if not self._is_staff(inter):
            await inter.response.send_message(view=plain(t(MSG_TEAM_ONLY, lang)), ephemeral=True)
            return
        service = _service(self.bot)
        if not getattr(service, "enabled", False):
            await inter.response.send_message(view=plain(t(MSG_UNAVAILABLE, lang)), ephemeral=True)
            return
        await inter.response.defer(ephemeral=True)
        result = await service.resolve_request(
            inter.guild.id if inter.guild else 0,
            request_id,
            actor_id=inter.user.id if inter.user else 0,
            actor_name=str(inter.user),
            note=note,
        )
        factory = EmbedFactory(inter.guild.id if inter.guild else None, lang)
        if not result:
            await inter.followup.send(view=plain(t(MSG_NOT_CHANGED, lang)), ephemeral=True)
            return
        embed = factory.success(t("Request done", lang), f"`{request_id}`")
        await inter.followup.send(view=card(embed), ephemeral=True)
        self._log_action(
            inter,
            action="resolve",
            metadata={"requestId": request_id},
        )

    @success.command(name="set-contact", description="Team only: change the contact person.",
                     extras=about(staff=True))
    @app_commands.describe(
        manager_name="Name of the contact person",
        manager_email="Email address",
        manager_discord="Discord name or ID",
        escalation_channel="Channel or link for urgent cases",
        escalation_notes="What to keep in mind in urgent cases",
    )
    async def set_contact(
        self,
        inter: discord.Interaction,
        manager_name: Optional[str] = None,
        manager_email: Optional[str] = None,
        manager_discord: Optional[str] = None,
        escalation_channel: Optional[str] = None,
        escalation_notes: Optional[str] = None,
    ) -> None:
        lang = language_for(inter)
        if not self._is_staff(inter):
            await inter.response.send_message(view=plain(t(MSG_TEAM_ONLY, lang)), ephemeral=True)
            return
        service = _contact_service(self.bot)
        if not getattr(service, "enabled", False):
            await inter.response.send_message(view=plain(t(MSG_UNAVAILABLE, lang)), ephemeral=True)
            return
        await inter.response.defer(ephemeral=True)
        contact = await service.update_contact(
            inter.guild.id if inter.guild else 0,
            manager_name=manager_name,
            manager_email=manager_email,
            manager_discord=manager_discord,
            escalation_channel=escalation_channel,
            escalation_notes=escalation_notes,
        )
        factory = EmbedFactory(inter.guild.id if inter.guild else None, lang)
        if not contact:
            await inter.followup.send(view=plain(t("I couldn't save this. Please try again later.", lang)), ephemeral=True)
            return
        embed = factory.success(
            t("Contact person saved", lang), t("The customer sees the new details from now on.", lang)
        )
        await inter.followup.send(view=card(embed), ephemeral=True)
        self._log_action(
            inter,
            action="update_contact",
            metadata={
                "manager": manager_name,
                "email": manager_email,
            },
        )

    @staticmethod
    def _parse_iso_timestamp(raw: str) -> Optional[str]:
        raw = (raw or "").strip()
        if not raw:
            return None
        normalized = raw.replace(" ", "T")
        normalized = normalized.replace("t", "T")
        normalized = normalized.replace("z", "Z")
        try:
            parsed = dt.datetime.fromisoformat(normalized.replace("Z", "+00:00"))
        except ValueError:
            return None
        return parsed.astimezone(dt.timezone.utc).isoformat().replace("+00:00", "Z")


async def setup(bot: commands.Bot) -> None:
    await bot.add_cog(SuccessPodCommands(bot))
