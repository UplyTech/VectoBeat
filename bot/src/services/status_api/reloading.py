"""Loads settings and commands anew while the bot runs."""

from __future__ import annotations

from typing import Any, cast

from src.utils.part import Part


class Reloading(Part):
    """Loads settings and commands anew while the bot runs."""

    async def _reload_configuration(self) -> None:
        """Invalidate caches/config and reconcile routing without full restart."""
        settings_service = getattr(self.bot, "server_settings", None)
        if settings_service:
            settings_service.invalidate_all()
        routing_service = getattr(self.bot, "regional_routing", None)
        if routing_service:
            try:
                await routing_service.reconcile_all()
            except Exception as exc:  # pragma: no cover - best-effort logging
                self.logger.warning("Routing reconcile during reload failed: %s", exc)
        search_cache = getattr(self.bot, "search_cache", None)
        if search_cache and hasattr(search_cache, "clear"):
            try:
                search_cache.clear()
            except Exception as e:
                self.logger.debug("Suppressed error clearing search cache: %s", e)
        # Drop status payload cache so next poll refreshes metrics
        self._cache = {"payload": None, "expires": 0.0}

    async def _reload_commands(self) -> None:
        """Reload bot extensions and resync slash commands to Discord."""
        bot = getattr(self, "bot", None)
        if not bot:
            return
        # Reload all loaded extensions to pick up code/config changes.
        try:
            extensions = list(getattr(bot, "extensions", {}).keys())
            for ext in extensions:
                try:
                    await bot.reload_extension(ext)
                except Exception as exc:
                    self.logger.warning("Failed to reload extension %s: %s", ext, exc)
        except Exception as exc:
            self.logger.warning("Extension reload sweep failed: %s", exc)
        # Resync application commands to Discord.
        sync_fn = getattr(bot, "_sync_application_commands", None)
        if callable(sync_fn):
            try:
                await cast(Any, sync_fn)()
                self.logger.info("Slash commands re-synced after control action.")
            except Exception as exc:
                self.logger.warning("Slash command resync failed: %s", exc)
        else:
            self.logger.warning("Bot does not expose _sync_application_commands; skipping resync.")
