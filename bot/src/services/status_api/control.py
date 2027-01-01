"""Starts, stops and restarts at the request of the team."""

from __future__ import annotations

import asyncio
import asyncio.subprocess
import json
import os
import signal
from typing import Awaitable, Callable, Optional

from aiohttp import web

from src.services.panel_service import PanelError
from src.utils.part import Part


class Control(Part):
    """Starts, stops and restarts at the request of the team."""

    async def _handle_control_action(self, request: web.Request) -> web.Response:
        if not self._authorized(request):
            return web.json_response({"error": "unauthorized"}, status=401)

        action = (request.match_info.get("action") or "").lower().strip()
        if not action:
            return web.json_response({"error": "action_required"}, status=400)

        try:
            payload = await request.json()
        except Exception:
            payload = {}

        # Map common aliases to our internal operations or configured commands.
        # reload-commands must always run the in-process Discord sync, never a shell command.
        if action in {"reload-commands", "reload_commands"}:
            await self._reload_commands()
        elif action in {"reload", "reload-config", "reload_config"}:
            await self._run_or_fallback(self.config.control_reload_cmd, self._reload_configuration)
        elif action == "settings":
            # Answers at once, the website has just sent this and is waiting.
            if service := getattr(self.bot, "managed_settings", None):
                self._settings_task = asyncio.create_task(service.refresh())
        elif action in {"restart-frontend", "restart_frontend"}:
            if not self.config.control_restart_frontend_cmd:
                return web.json_response({"error": "not_set_up"}, status=409)
            await self._run_or_fallback(self.config.control_restart_frontend_cmd, self._noop)
        elif action in {"start", "start-bot", "start_bot"}:
            if not self.config.control_start_cmd:
                return web.json_response({"error": "not_set_up"}, status=409)
            await self._run_or_fallback(self.config.control_start_cmd, self._noop)
        elif action in {"restart", "restart-bot", "restart_bot"}:
            await self._run_or_fallback(self.config.control_restart_cmd, self._leave_soon)
        elif action in {"stop", "stop-bot", "stop_bot"}:
            if not self.config.control_stop_cmd:
                return web.json_response({"error": "not_set_up"}, status=409)
            await self._run_or_fallback(self.config.control_stop_cmd, self._noop)
        elif action in {"hot-patch", "hot_patch"}:
            # Zero-downtime patch: reload config + extensions without restart.
            await self._reload_configuration()
            await self._reload_commands()
        else:
            return web.json_response({"error": "unknown_action"}, status=400)

        return web.json_response({"ok": True, "action": action, "payload": payload})

    async def _handle_guild_action(self, request: web.Request) -> web.Response:
        """Music control from the Control Panel for one server."""
        if not self._authorized(request):
            return web.json_response({"error": "unauthorized"}, status=401)
        guild_id = str(request.match_info.get("guild_id") or "")
        if not guild_id.isdigit():
            return web.json_response({"error": "invalid_guild"}, status=400)
        try:
            data = await request.json()
        except (json.JSONDecodeError, UnicodeDecodeError):
            data = {}
        try:
            result = await self.bot.panel.handle(
                int(guild_id), str(request.match_info.get("action") or ""), data if isinstance(data, dict) else {}
            )
        except PanelError as exc:
            return web.json_response({"error": exc.code}, status=exc.status)
        except (TypeError, ValueError):
            return web.json_response({"error": "invalid_value"}, status=400)
        return web.json_response({"ok": True, "result": result})

    async def _run_or_fallback(self, command: Optional[str], fallback: Callable[[], Awaitable[None]]) -> None:
        """Run a shell command when provided, otherwise use a Python fallback."""
        if command:
            await self._run_shell(command)
        else:
            await fallback()

    async def _run_shell(self, command: str) -> None:
        """Execute a shell command; log errors but do not raise to the caller."""
        try:
            proc = await asyncio.subprocess.create_subprocess_shell(command)
            await proc.communicate()
            if proc.returncode != 0:
                self.logger.warning("Control command failed (%s) exit=%s", command, proc.returncode)
        except Exception as exc:
            self.logger.warning("Control command error for '%s': %s", command, exc)

    async def _leave_soon(self) -> None:
        """End like `docker stop` does: everything is saved, and Docker starts the bot again.

        The website waits for an answer, so the signal comes a moment later.
        """
        asyncio.get_running_loop().call_later(1.0, os.kill, os.getpid(), signal.SIGTERM)

    async def _noop(self) -> None:
        return None
