"""Takes over settings when the website says they have changed."""

from __future__ import annotations

from aiohttp import web

from src.utils.part import Part


class Reconcile(Part):
    """Takes over settings when the website says they have changed."""

    async def _handle_reconcile(self, request: web.Request) -> web.Response:
        if not self._authorized(request):
            return web.json_response({"error": "unauthorized"}, status=401)
        try:
            payload = await request.json()
        except Exception:
            return web.json_response({"error": "invalid_json"}, status=400)
        guild_id = payload.get("guildId")
        if isinstance(guild_id, str):
            guild_id = guild_id.strip()
        try:
            resolved_guild = int(guild_id)
        except (TypeError, ValueError):
            return web.json_response({"error": "guild_required"}, status=400)

        settings_service = getattr(self.bot, "server_settings", None)
        if settings_service:
            settings_service.invalidate(resolved_guild)

        regional_service = getattr(self.bot, "regional_routing", None)
        if regional_service:
            await regional_service.reconcile_guild(resolved_guild)

        return web.json_response({"ok": True})

    async def _handle_reconcile_settings(self, request: web.Request) -> web.Response:
        if not self._authorized(request):
            return web.json_response({"error": "unauthorized"}, status=401)

        try:
            payload = await request.json()
        except Exception:
            return web.json_response({"error": "invalid_json"}, status=400)

        guild_id = payload.get("guildId")
        if isinstance(guild_id, str):
            guild_id = guild_id.strip()
        try:
            resolved_guild = int(guild_id)
        except (TypeError, ValueError):
            return web.json_response({"error": "guild_required"}, status=400)

        settings_service = getattr(self.bot, "server_settings", None)
        if settings_service:
            settings_service.invalidate(resolved_guild)
            try:
                await settings_service.get_settings(resolved_guild)
            except Exception as exc:  # pragma: no cover - best-effort warmup
                self.logger.debug("Settings prefetch failed for guild %s: %s", resolved_guild, exc)
            await self._reapply_guild_server_policies(resolved_guild)

        return web.json_response({"ok": True})

    async def _handle_reconcile_defaults(self, request: web.Request) -> web.Response:
        if not self._authorized(request):
            return web.json_response({"error": "unauthorized"}, status=401)

        try:
            payload = await request.json()
        except Exception:
            return web.json_response({"error": "invalid_json"}, status=400)

        discord_id = payload.get("discordId") or payload.get("discord_id")
        settings = payload.get("settings") if isinstance(payload, dict) else None
        settings_service = getattr(self.bot, "server_settings", None)
        if settings_service and isinstance(settings, dict):
            try:
                settings_service.invalidate_all()
                await settings_service.refresh_global_defaults(discord_id, settings)
                await self._reapply_all_server_policies()
            except Exception as exc:  # pragma: no cover - best effort
                self.logger.warning("Failed to apply global defaults: %s", exc)
        return web.json_response({"ok": True})
