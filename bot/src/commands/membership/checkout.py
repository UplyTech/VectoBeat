"""The command /membership checkout."""

from __future__ import annotations

import discord
from discord import app_commands

from src.commands.membership.group import membership
from src.utils.cards import card, plain
from src.utils.card_view import CardView
from src.utils.embeds import EmbedFactory
from src.utils.i18n import language_for, t
from src.utils.part import CommandPart
from src.utils.payments import PAYMENTS_SOON_MESSAGE, payments_enabled


class Checkout(CommandPart):
    """The command /membership checkout."""

    @membership.command(name="checkout", description="Book a plan for this server. You pay on Stripe.")
    @app_commands.describe(
        tier="The plan you want",
        billing_cycle="How often you pay",
        email="Email address for the invoice",
    )
    @app_commands.choices(
        tier=[
            app_commands.Choice(name="Starter", value="starter"),
            app_commands.Choice(name="Pro", value="pro"),
        ],
        billing_cycle=[
            app_commands.Choice(name="Monthly", value="monthly"),
            app_commands.Choice(name="Yearly", value="yearly"),
        ],
    )
    async def checkout(
        self,
        inter: discord.Interaction,
        tier: app_commands.Choice[str],
        billing_cycle: app_commands.Choice[str],
        email: str,
    ) -> None:
        lang = language_for(inter)
        if not payments_enabled():
            # Sales are off (#80): no Stripe link is created or shown.
            await inter.response.send_message(view=plain(t(PAYMENTS_SOON_MESSAGE, lang)), ephemeral=True)
            return
        if not inter.guild:
            await inter.response.send_message(view=plain(t("This command only works on a server.", lang)), ephemeral=True)
            return
        if "@" not in email or "." not in email:
            await inter.response.send_message(view=plain(t("Please enter a valid email address.", lang)), ephemeral=True)
            return

        await inter.response.defer(ephemeral=True, thinking=True)
        checkout_url = None
        try:
            checkout_url = await self._create_checkout_link(
                guild_id=inter.guild.id,
                guild_name=inter.guild.name,
                tier=tier.value,
                billing_cycle=billing_cycle.value,
                email=email.strip(),
                requester_id=inter.user.id,
                requester_name=getattr(inter.user, "global_name", None) or inter.user.display_name,
                lang=lang,
            )
        except Exception as exc:
            logger = getattr(self.bot, "logger", None)
            if logger:
                logger.warning("Checkout failed for guild %s: %s", inter.guild.id, exc)

        if not checkout_url:
            failed = t("The checkout couldn't be started.", lang)
            hint = t("Please try again later or book the plan in the Control Panel.", lang)
            await inter.followup.send(view=plain(f"{failed} {hint}"), ephemeral=True)
            return

        embed = EmbedFactory(inter.guild.id, lang).primary(t("Almost done", lang))
        embed.description = t(
            "Your order: {plan} ({cycle}) for **{server}**. You pay on Stripe, the button below takes you there.",
            lang,
            plan=tier.name,
            cycle=t(billing_cycle.name, lang),
            server=inter.guild.name,
        )
        embed.add_field(name=t("Invoice to", lang), value=email, inline=True)

        view = CardView()
        view.add_item(discord.ui.Button(label=t("Pay on Stripe", lang), url=checkout_url))
        view.add_item(discord.ui.Button(label=t("Control Panel", lang), url=f"{self._api_base}/account"))

        await inter.followup.send(view=card(embed, view), ephemeral=True)
