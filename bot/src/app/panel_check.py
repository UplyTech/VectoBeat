"""Compares the limits of bot and website at the start."""

import discord

from src.services.server_settings.states import PanelParitySnapshot
from src.utils.part import Part


class PanelCheck(Part):
    """Compares the limits of bot and website at the start."""

    async def _validate_panel_parity_on_startup(self) -> None:
        """Fetch control-panel settings for every guild and ensure we enforce them."""
        if not getattr(self, "server_settings", None) or not self.server_settings.enabled:
            return
        await self.wait_until_ready()
        guilds = list(self.guilds or [])
        if not guilds:
            return
        if self.logger:
            self.logger.info("Validating control-panel parity for %s guilds...", len(guilds))
        adjustments = 0
        for guild in guilds:
            try:
                snapshot = await self.server_settings.parity_snapshot(guild.id)
            except Exception as exc:
                if self.logger:
                    self.logger.warning("Unable to validate panel controls for guild %s: %s", guild.id, exc)
                continue
            if self.logger and self._log_panel_parity(guild, snapshot):
                adjustments += 1
            if hasattr(self, "regional_routing"):
                try:
                    await self.regional_routing.reconcile_guild(guild.id)
                except Exception as exc:  # pragma: no cover - defensive logging
                    if self.logger:
                        self.logger.debug("Routing reconcile failed for guild %s during startup: %s", guild.id, exc)
        if self.logger:
            self.logger.info(
                "Panel control validation finished for %s guilds (%s adjustments).",
                len(guilds),
                adjustments,
            )

    def _log_panel_parity(self, guild: discord.Guild, snapshot: PanelParitySnapshot) -> bool:
        """Log parity state for ``guild`` and return True if adjustments were required."""
        if not self.logger:
            return False
        adjusted = False
        if snapshot.plan_queue_cap is not None and snapshot.raw_queue_limit > snapshot.plan_queue_cap:
            adjusted = True
            self.logger.warning(
                "Guild %s (%s) requested queue cap %s above plan cap %s; enforcing %s.",
                guild.name,
                guild.id,
                snapshot.raw_queue_limit,
                snapshot.plan_queue_cap,
                snapshot.effective_queue_limit,
            )
        if snapshot.raw_region not in snapshot.allowed_regions:
            adjusted = True
            self.logger.warning(
                "Guild %s (%s) requested Lavalink region '%s' outside %s; using '%s'.",
                guild.name,
                guild.id,
                snapshot.raw_region,
                ", ".join(snapshot.allowed_regions),
                snapshot.effective_region,
            )
        if snapshot.raw_automation_mode != snapshot.automation_mode:
            adjusted = True
            self.logger.warning(
                "Guild %s (%s) requested automation '%s' but plan allows '%s'; clamped to '%s'.",
                guild.name,
                guild.id,
                snapshot.raw_automation_mode,
                snapshot.allowed_automation_mode,
                snapshot.automation_mode,
            )

        queue_summary = (
            "unlimited"
            if snapshot.plan_queue_cap is None
            else f"{snapshot.effective_queue_limit:,}"
        )
        self.logger.info(
            "Panel parity ok for %s (%s): queue=%s automation=%s region=%s branding=%s prefix=%s",
            guild.name,
            snapshot.tier.capitalize(),
            queue_summary,
            snapshot.automation_mode,
            snapshot.effective_region,
            snapshot.branding_accent,
            snapshot.prefix,
        )
        return adjusted
