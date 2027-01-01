"""Slash commands to surface membership status and start Stripe checkout from Discord."""

from __future__ import annotations

import aiohttp
from discord.ext import commands

from src.commands.membership.checkout import Checkout
from src.commands.membership.group import membership
from src.commands.membership.links import CheckoutLinks
from src.commands.membership.status import MembershipStatus
from src.configs.settings import CONFIG
from src.utils.i18n import mark


class MembershipCommands(CheckoutLinks, Checkout, MembershipStatus, commands.Cog):
    """Expose membership visibility + checkout flows directly in Discord."""

    help_area = mark("Plan")
    help_place = 130

    membership = membership

    def __init__(self, bot: commands.Bot) -> None:
        self.bot = bot
        self._api_base = (CONFIG.control_panel_api.base_url or "http://127.0.0.1:3000").rstrip("/")
        timeout = max(6, CONFIG.control_panel_api.timeout_seconds)
        self._http_timeout = aiohttp.ClientTimeout(total=timeout)
        self._http_session: aiohttp.ClientSession | None = None

    async def cog_unload(self) -> None:
        if self._http_session and not self._http_session.closed:
            await self._http_session.close()
            self._http_session = None


async def setup(bot: commands.Bot) -> None:
    await bot.add_cog(MembershipCommands(bot))
