"""Slash commands to surface membership status and start Stripe checkout from Discord."""

from __future__ import annotations

import aiohttp
import discord
from discord import app_commands
from discord.ext import commands

from src.configs.settings import CONFIG
from src.services.server_settings_service import ServerSettingsService
from src.utils.cards import card, CardView, plain
from src.utils.embeds import EmbedFactory
from src.utils.i18n import language_for, mark, t, tn
from src.utils.payments import PAYMENTS_SOON_MESSAGE, payments_enabled
from src.utils.plan_capabilities import get_plan_capabilities

SOURCE_LABELS = {"core": mark("5 sources"), "extended": mark("15 sources"), "unlimited": mark("All sources")}
AUTOMATION_LABELS = {
    "off": mark("Off"),
    "smart": mark("Only when something is stuck"),
    "full": mark("Everything by itself"),
}


def _settings(bot: commands.Bot) -> ServerSettingsService:
    service = getattr(bot, "server_settings", None)
    if not service:
        raise RuntimeError("ServerSettingsService not initialised on bot.")
    return service


class MembershipCommands(commands.Cog):
    """Expose membership visibility + checkout flows directly in Discord."""

    help_area = mark("Plan")
    help_place = 130

    def __init__(self, bot: commands.Bot) -> None:
        self.bot = bot
        self._api_base = (CONFIG.control_panel_api.base_url or "http://127.0.0.1:3000").rstrip("/")
        timeout = max(6, CONFIG.control_panel_api.timeout_seconds)
        self._http_timeout = aiohttp.ClientTimeout(total=timeout)
        self._http_session: aiohttp.ClientSession | None = None

    async def _session(self) -> aiohttp.ClientSession:
        """Reuse a single HTTP session to avoid connection setup overhead."""
        if self._http_session is None or self._http_session.closed:
            self._http_session = aiohttp.ClientSession(timeout=self._http_timeout)
        return self._http_session

    async def cog_unload(self) -> None:
        if self._http_session and not self._http_session.closed:
            await self._http_session.close()
            self._http_session = None

    membership = app_commands.Group(
        name="membership",
        description="See the plan of this server or book one.",
        guild_only=True,
    )

    async def _current_tier(self, guild_id: int) -> str:
        try:
            return await _settings(self.bot).tier(guild_id)
        except Exception:  # pragma: no cover - defensive fallback
            logger = getattr(self.bot, "logger", None)
            if logger:
                logger.warning("Unable to resolve tier for guild %s", guild_id)
            return "free"

    async def _create_checkout_link(
        self,
        *,
        guild_id: int,
        guild_name: str,
        tier: str,
        billing_cycle: str,
        email: str,
        requester_id: int,
        requester_name: str | None,
        lang: str,
    ) -> str | None:
        url = f"{self._api_base}/api/checkout"
        payload = {
            "tierId": tier,
            "billingCycle": billing_cycle,
            "customerEmail": email,
            "discordId": str(requester_id),
            "guildId": str(guild_id),
            "guildName": guild_name,
            "customerName": requester_name or "",
            "successPath": "/success",
            "cancelPath": "/failed",
            "locale": lang,
        }
        headers = {"Content-Type": "application/json"}

        session = await self._session()
        async with session.post(url, json=payload, headers=headers) as resp:
            data = await resp.json()
            if not resp.ok:
                raise RuntimeError(data.get("error") or f"Checkout start failed ({resp.status}).")
            return data.get("url")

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


async def setup(bot: commands.Bot) -> None:
    await bot.add_cog(MembershipCommands(bot))
