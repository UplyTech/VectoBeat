"""Starts and ends the small web server."""

from __future__ import annotations

import asyncio
import asyncio.subprocess

from aiohttp import ClientSession, web

from src.utils.part import Part


class Serving(Part):
    """Starts and ends the small web server."""

    # ------------------------------------------------------------------ lifecycle
    async def start(self) -> None:
        if not self.enabled or self._runner:
            return

        self._register_lavalink_hooks()

        self._app = web.Application()
        self._app.router.add_get("/", self._handle_status)
        self._app.router.add_get("/status", self._handle_status)
        self._app.router.add_get("/health", self._handle_health)
        self._app.router.add_post("/reconcile-routing", self._handle_reconcile)
        self._app.router.add_post("/reconcile-settings", self._handle_reconcile_settings)
        self._app.router.add_post("/reconcile-defaults", self._handle_reconcile_defaults)
        self._app.router.add_post("/control/{action}", self._handle_control_action)
        self._app.router.add_post("/guild/{guild_id}/{action}", self._handle_guild_action)

        self._runner = web.AppRunner(self._app)
        await self._runner.setup()
        self._site = web.TCPSite(self._runner, host=self.config.host, port=self.config.port)
        await self._site.start()
        self.logger.info("Status API listening on %s:%s", self.config.host, self.config.port)
        usage_bootstrapped = False
        if self._push_endpoint or self._event_endpoint or self._usage_endpoint:
            self._http_session = ClientSession()
            if self._usage_endpoint:
                usage_bootstrapped = await self._load_usage_totals()
            if not usage_bootstrapped:
                await self._restore_usage_from_disk()
            await self._bootstrap_counters()
        else:
            await self._restore_usage_from_disk()
        if self._push_endpoint:
            self._push_task = asyncio.create_task(self._push_loop())
        if self._event_endpoint:
            self._event_worker = asyncio.create_task(self._event_loop())

    async def close(self) -> None:
        if self._push_task:
            self._push_task.cancel()
            try:
                await self._push_task
            except asyncio.CancelledError:
                pass
            self._push_task = None
        if self._event_worker:
            self._event_worker.cancel()
            try:
                await self._event_worker
            except asyncio.CancelledError:
                pass
            self._event_worker = None
        if self._usage_sync_task:
            self._usage_sync_task.cancel()
            try:
                await self._usage_sync_task
            except asyncio.CancelledError:
                pass
            self._usage_sync_task = None
        if self._usage_endpoint and self._http_session:
            try:
                await self._send_usage_totals()
            except Exception as e:
                self.logger.warning("Failed to send usage totals on close: %s", e)
        if self._http_session:
            await self._http_session.close()
            self._http_session = None
        if self._site:
            await self._site.stop()
            self._site = None
        if self._runner:
            await self._runner.cleanup()
            self._runner = None
        await self._persist_usage(force=True)
        self._app = None

    # ------------------------------------------------------------------ lavalink hooks
    def _register_lavalink_hooks(self) -> None:
        client = getattr(self.bot, "lavalink", None)
        if not client:
            return
        client.add_event_hooks(self)
