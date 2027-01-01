"""Values that several files of this folder share."""

import asyncio
from types import SimpleNamespace

from aiohttp import web
from tests.storage_kit import ADDRESS

from src.configs.sections.storage import RedisConfig
from src.services import storage
from src.services.storage import Records
from src.services.store import common as store_common
from src.services.store.client import connect
from src.services.store.names import digest


class Website:
    """What /api/bot/records does, in memory."""

    def __init__(self):
        self.rows, self.away, self.asked = {}, False, []

    async def handle(self, request):
        assert request.headers["Authorization"] == "Bearer key"
        if self.away:
            return web.json_response({"error": "failed"}, status=503)
        if request.method == "GET":
            return web.json_response({"index": [[key, digest(value)] for key, (_kind, value) in self.rows.items()], "next": None})
        body = await request.json()
        self.asked.append(body)
        if "read" in body:
            return web.json_response({"records": [{"key": key, "kind": self.rows[key][0], "value": self.rows[key][1]} for key in body["read"] if key in self.rows]})
        for change in body["write"]:
            if change["value"] is None:
                self.rows.pop(change["key"], None)
            else:
                self.rows[change["key"]] = (change["kind"], change["value"])
        return web.json_response({"written": len(body["write"])})


def with_world(scenario):
    """Run ``scenario`` with an empty Redis and a website."""
    async def run():
        from urllib.parse import urlparse
        parts = urlparse(ADDRESS)
        config = RedisConfig(host=parts.hostname, port=parts.port or 6379, username=parts.username or None, password=parts.password, db=int(parts.path.strip("/") or 0))
        client = connect(config)
        plain = storage.redis.Redis(host=config.host, port=config.port, username=config.username, password=config.password, db=config.db, decode_responses=True)
        await plain.flushdb()
        website = Website()
        app = web.Application()
        app.router.add_route("*", store_common.PATH, website.handle)
        runner = web.AppRunner(app)
        await runner.setup()
        site = web.TCPSite(runner, "127.0.0.1", 0)
        await site.start()
        port = site._server.sockets[0].getsockname()[1]
        records = Records(client, SimpleNamespace(enabled=True, base_url=f"http://127.0.0.1:{port}", api_key="key"))
        try:
            await scenario(client, plain, website, records)
        finally:
            await records.close()
            await runner.cleanup()
            await plain.flushdb()
            await client.aclose()
            await plain.aclose()
    asyncio.run(run())
