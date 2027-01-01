"""Checks who may read the status and answers them."""

from __future__ import annotations

import hmac

from aiohttp import web

from src.services.status_api.common import PRIVATE_PARTS
from src.utils.part import Part


class StatusAccess(Part):
    """Checks who may read the status and answers them."""

    # ------------------------------------------------------------------ request handlers
    def _authorized(self, request: web.Request, *, read_only: bool = False) -> bool:
        """Check the status API key in constant time.

        Fail-closed: without a configured key only the read-only status
        endpoint can be opened, and only with ``allow_unauthenticated``. The
        reconcile and control endpoints always need the key. The key is read
        only from the Authorization header, never from the query string, where
        it would end up in access and proxy logs.
        """
        if read_only and self.config.allow_unauthenticated:
            return True
        expected = (self.config.api_key or "").strip()
        if not expected:
            return False
        candidates = []
        auth_header = request.headers.get("Authorization") or ""
        if auth_header.startswith("Bearer "):
            candidates.append(auth_header[len("Bearer "):])
        matched = False
        for candidate in candidates:
            if hmac.compare_digest(candidate.encode("utf-8"), expected.encode("utf-8")):
                matched = True
        return matched

    async def _handle_status(self, request: web.Request) -> web.Response:
        if not self._authorized(request, read_only=True):
            return web.json_response({"error": "unauthorized"}, status=401)

        payload = await self._snapshot()
        if not self._authorized(request):
            # Without the key only numbers: which servers there are and what they hear is nobody else's business.
            payload = {key: value for key, value in payload.items() if key not in PRIVATE_PARTS}
        return web.json_response(payload)

    async def _handle_health(self, _request: web.Request) -> web.Response:
        """For the check of the container. Says nothing but that the bot is there."""
        return web.json_response({"ok": True})
