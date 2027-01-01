"""A server for the tests of the larger panel services: people, text channels and real playlist storage."""

from datetime import datetime, timezone
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import lavalink

from src.configs.sections.storage import RedisConfig
from src.services.playlist_service import PlaylistService
from tests.panel_service_kit import make

KAYA, MILA = "42", "43"


def utc(*parts):
    return datetime(*parts, tzinfo=timezone.utc)


def song(title, author="Artist", minutes=3, source="youtube"):
    info = {
        "identifier": title, "isSeekable": True, "isStream": False, "author": author, "length": minutes * 60_000,
        "title": title, "uri": f"https://music.test/{title}", "sourceName": source, "artworkUrl": None,
    }
    return lavalink.AudioTrack({"encoded": f"enc-{title}", "info": info}, requester=0)


def text_channel(channel_id, may_write=True):
    rights = SimpleNamespace(view_channel=True, send_messages=may_write, embed_links=may_write)
    return SimpleNamespace(id=channel_id, name=f"text-{channel_id}", permissions_for=lambda _me: rights, send=AsyncMock())


def world(*, tier="pro", queue=(), current=None, names=None):
    """Return the panel service, the bot and the player."""
    service, bot, player = make(queue=queue, current=current)
    redis = bot.playlist_service._redis
    bot.playlist_service = PlaylistService(RedisConfig(host="localhost", port=6379, password="", db=0))
    bot.playlist_service._redis = redis
    bot.server_settings.get_settings = AsyncMock(return_value=SimpleNamespace(tier=tier, settings={}))
    bot.server_settings.source_policy = AsyncMock(return_value=("unlimited", None))
    bot.profile_manager.get.return_value.language = "en"
    node = MagicMock()
    node.get_info = AsyncMock(return_value={"sourceManagers": ["youtube", "soundcloud", "spotify"]})
    bot.lavalink.node_manager.available_nodes = [node]
    guild = bot.guilds[0]
    guild.text_channels = [text_channel(31), text_channel(32, may_write=False)]
    names = names or {KAYA: "Kaya", MILA: "Mila"}
    service._look_up = AsyncMock(side_effect=lambda _guild, ids: {
        int(user): {"name": names[str(user)], "avatar": None, "bot": False} for user in ids if str(user) in names
    })
    return service, bot, player
