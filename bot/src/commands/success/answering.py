"""Accept, plan and finish a request."""

from __future__ import annotations

from typing import Optional

import discord
from discord import app_commands

from src.commands.success.common import MSG_NOT_CHANGED, MSG_TEAM_ONLY, MSG_UNAVAILABLE, _service
from src.commands.success.group import success
from src.utils.cards import card, plain
from src.utils.command_topics import about
from src.utils.embeds import EmbedFactory
from src.utils.i18n import language_for, t
from src.utils.part import CommandPart


class SuccessAnswering(CommandPart):
    """Accept, plan and finish a request."""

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
