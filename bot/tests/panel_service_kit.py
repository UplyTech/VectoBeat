"""Values that several files of this folder share."""

from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

from tests.fake_redis import FakeRedis

from src.services.panel_service import PanelService


def track(title, duration=1000):
    return SimpleNamespace(title=title, author="A", duration=duration, uri=None, artwork_url=None, source_name="youtube", requester=7)


def make(queue=(), current=None, connected=True, allowed=True, remaining=0):
    player = MagicMock()
    player.is_connected, player.queue, player.current, player.paused = connected, list(queue), current, False
    player.volume, player.loop, player.position, player.channel_id, player.guild_id = 80, 0, 500, 11, 1
    player.add.side_effect = lambda item: player.queue.append(item)
    for name in ("set_pause", "skip", "stop", "set_volume", "seek", "play"):
        setattr(player, name, AsyncMock())
    kept = {}
    player.fetch.side_effect, player.store.side_effect = kept.get, kept.__setitem__
    player.set_volume.side_effect = lambda level: setattr(player, "volume", level)
    channel = SimpleNamespace(id=11, name="Living room", members=[SimpleNamespace(bot=False)])
    guild = MagicMock(id=1, voice_channels=[channel], text_channels=[], scheduled_events=[], roles=[SimpleNamespace(id=5), SimpleNamespace(id=6)])
    guild.name = "Friday Lounge"
    bot = MagicMock(guilds=[guild])
    bot.user.id = 99
    bot.get_guild.side_effect = lambda guild_id: guild if guild_id == 1 else None
    bot.lavalink.player_manager.get.return_value = player
    bot.lavalink.get_tracks = AsyncMock()
    bot.queue_sync.publish_state = AsyncMock()
    bot.server_settings.check_queue_capacity = AsyncMock(return_value=SimpleNamespace(allowed=allowed, remaining=remaining))
    bot.server_settings.filter_tracks_for_guild = AsyncMock(side_effect=lambda _guild_id, tracks: (tracks, None, "core"))
    bot.dj_permissions.record_action = AsyncMock()
    bot.playlist_service = MagicMock(_redis=FakeRedis())
    bot.playlist_service.load_playlist = AsyncMock(return_value=([track("Saved")], None))
    return PanelService(bot), bot, player
