"""Names the contact of a server."""

from __future__ import annotations

from typing import Optional

import discord
from discord import app_commands

from src.commands.success.checks import _contact_service
from src.commands.success.common import MSG_TEAM_ONLY, MSG_UNAVAILABLE
from src.commands.success.group import success
from src.utils.cards import card, plain
from src.utils.command_topics import about
from src.utils.embeds import EmbedFactory
from src.utils.i18n import language_for, t
from src.utils.part import CommandPart


class SuccessAssigning(CommandPart):
    """Names the contact of a server."""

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
