"""Links that lead into our own network never reach the music server."""

import socket

import pytest
from lavalink.server import LoadResult

from src.services.lavalink import client as lavalink_client
from src.utils import addresses


@pytest.mark.parametrize("url", [
    "http://127.0.0.1:2333/version", "http://10.0.0.4/", "http://[::1]/", "http://169.254.169.254/latest/meta-data",
    "http://redis:6379", "http://localhost/", "http://db.internal/", "http://2130706433/", "http://[bad", "ftp://example.com/a.mp3",
])
def test_own_addresses_are_not_public(url):
    assert not addresses.is_public(url)


@pytest.mark.asyncio
async def test_a_name_that_stands_for_an_own_address_is_refused(monkeypatch):
    found = {"good.example.com": "93.184.216.34", "evil.example.com": "10.0.0.5"}

    async def look_up(_loop, host, *_args, **_kwargs):
        if host not in found:
            raise socket.gaierror
        return [(socket.AF_INET, socket.SOCK_STREAM, 6, "", (found[host], 0))]

    monkeypatch.setattr("asyncio.base_events.BaseEventLoop.getaddrinfo", look_up)
    assert await addresses.leads_outside("https://good.example.com/a.mp3")
    assert await addresses.leads_outside("https://unknown.example.com/a.mp3")
    assert not await addresses.leads_outside("https://evil.example.com/a.mp3")


@pytest.mark.asyncio
async def test_the_music_server_is_not_asked(monkeypatch):
    asked = []

    async def ask(_self, query, *_args):
        asked.append(query)
        return LoadResult.empty()

    monkeypatch.setattr("lavalink.Client.get_tracks", ask)
    client = lavalink_client.MusicClient(1)
    for query in ("http://127.0.0.1/a.mp3", "HTTP://redis:6379/", "scsearch:night drive"):
        await client.get_tracks(query)
    assert asked == ["scsearch:night drive"]


def test_nothing_the_bot_writes_can_ring_a_whole_server():
    import ast
    from pathlib import Path

    root = Path(__file__).resolve().parents[1] / "src"
    for name in ("main.py", "services/extra/bot.py"):
        calls = [node for node in ast.walk(ast.parse((root / name).read_text("utf-8"))) if isinstance(node, ast.Call) and any(word.arg == "chunk_guilds_at_startup" for word in node.keywords)]
        assert calls
        for call in calls:
            assert [ast.unparse(word.value) for word in call.keywords if word.arg == "allowed_mentions"] == ["discord.AllowedMentions.none()"]


def test_the_title_of_a_song_brings_no_link_of_its_own():
    import discord

    from src.utils.cards import card

    text = str(card(discord.Embed(title="Song](https://evil.test) [Live] *x*", url="https://good.test/1")).to_components())
    assert "Song\\\\](https://evil.test)" in text and "](https://good.test/1)" in text
