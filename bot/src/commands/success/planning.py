"""Plans a date for a request."""

from __future__ import annotations

import datetime as dt
from typing import Optional

import discord
from discord import app_commands

from src.commands.success.checks import _format_timestamp
from src.commands.success.common import MSG_NOT_CHANGED, MSG_TEAM_ONLY, MSG_UNAVAILABLE, _service
from src.commands.success.group import success
from src.utils.cards import card, plain
from src.utils.command_topics import about
from src.utils.embeds import EmbedFactory
from src.utils.i18n import language_for, t
from src.utils.part import CommandPart


class SuccessPlanning(CommandPart):
    """Plans a date for a request."""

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
