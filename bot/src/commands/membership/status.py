"""The command /membership status."""

from __future__ import annotations

import discord

from src.commands.membership.common import AUTOMATION_LABELS, SOURCE_LABELS
from src.commands.membership.group import membership
from src.utils.cards import card, plain
from src.utils.card_view import CardView
from src.utils.embeds import EmbedFactory
from src.utils.i18n import language_for, t, tn
from src.utils.part import CommandPart
from src.utils.payments import PAYMENTS_SOON_MESSAGE, payments_enabled
from src.utils.plan_capabilities import get_plan_capabilities


class MembershipStatus(CommandPart):
    """The command /membership status."""

    @membership.command(name="status", description="Show the plan of this server.")
    async def status(self, inter: discord.Interaction) -> None:
        lang = language_for(inter)
        if not inter.guild:
            await inter.response.send_message(view=plain(t("This command only works on a server.", lang)), ephemeral=True)
            return
        await inter.response.defer(ephemeral=True, thinking=True)

        tier = await self._current_tier(inter.guild.id)
        plan = get_plan_capabilities(tier)
        queue_cap = plan.get("limits", {}).get("queue")
        automation = plan.get("serverSettings", {}).get("maxAutomationLevel", "off")
        sources = plan.get("serverSettings", {}).get("maxSourceAccessLevel", "core")

        factory = EmbedFactory(inter.guild.id, lang)
        embed = factory.primary(t("The plan of this server", lang))
        embed.add_field(name=t("Plan", lang), value=tier.capitalize(), inline=True)
        if queue_cap:
            length = tn("Up to {count} song", "Up to {count} songs", queue_cap, lang)
            embed.add_field(name=t("Queue", lang), value=length, inline=True)
        embed.add_field(name=t("Music from", lang), value=t(SOURCE_LABELS.get(sources, str(sources)), lang), inline=True)
        embed.add_field(name=t("Runs by itself", lang), value=t(AUTOMATION_LABELS.get(automation, str(automation)), lang), inline=True)
        view = CardView()
        view.add_item(discord.ui.Button(label=t("Control Panel", lang), url=f"{self._api_base}/account"))
        if payments_enabled():
            embed.description = t("With `/membership checkout` you book a plan for this server.", lang)
            view.add_item(discord.ui.Button(label=t("Prices", lang), url=f"{self._api_base}/pricing"))
        else:
            # Sales are off (#80): no purchase link, only the note.
            embed.description = t(PAYMENTS_SOON_MESSAGE, lang)

        await inter.followup.send(view=card(embed, view), ephemeral=True)
