"""Lyrics, sound, channel and label on the website."""

from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import lavalink
import pytest
from redis import RedisError
from tests.panel_service_kit import make, track

from src.services.panel_service import PanelError


# ---------------------------------------------------------------- lyrics, sound, channel, label
@pytest.mark.asyncio
async def test_lyrics_come_with_the_time_of_each_line():
    service, bot, _player = make(current=track("A", 180_000))
    bot.lyrics_service.fetch = AsyncMock(return_value={"source": "LRCLIB", "provider_url": "https://l/1", "lines": [{"timestamp": 1200, "text": "First"}]})
    answer = await service.handle(1, "lyrics", {})
    assert answer == {"title": "A", "source": "LRCLIB", "url": "https://l/1", "lines": [{"at": 1200, "text": "First"}]}
    bot.lyrics_service.fetch.assert_awaited_once_with(title="A", artist="A", duration_ms=180_000)
    bot.lyrics_service.fetch = AsyncMock(return_value=None)
    assert (await service.handle(1, "lyrics", {}))["lines"] == []


@pytest.mark.asyncio
async def test_sound_is_set_shown_and_switched_off():
    service, _bot, player = make(current=track("A"))
    stored = {}
    player.store.side_effect = stored.__setitem__
    player.fetch.side_effect = lambda key, default=None: stored.get(key, default)
    player.set_filter, player.remove_filter = AsyncMock(), AsyncMock()
    await service.handle(1, "sound", {"mode": "bass"})
    equalizer = player.set_filter.await_args.args[0]
    assert isinstance(equalizer, lavalink.Equalizer)
    assert len(equalizer.values) == 15 and all(-0.25 <= gain <= 1 for gain in equalizer.values) and equalizer.values[0] > 0
    assert (await service.handle(1, "state", {}))["sound"] == "bass"
    await service.handle(1, "sound", {"mode": "off"})
    player.remove_filter.assert_awaited_once_with(lavalink.Equalizer)
    assert (await service.handle(1, "state", {}))["sound"] == "off"
    with pytest.raises(PanelError, match="invalid_mode"):
        await service.handle(1, "sound", {"mode": "loud"})


def other_channel(connect=True, speak=True):
    return SimpleNamespace(id=12, name="Stage", members=[], permissions_for=MagicMock(return_value=SimpleNamespace(connect=connect, speak=speak)))


@pytest.mark.asyncio
async def test_channel_can_be_changed_while_playing():
    service, bot, _player = make(current=track("A"))
    guild, target = bot.guilds[0], other_channel()
    guild.voice_channels.append(target)
    guild.change_voice_state = AsyncMock()
    await service.handle(1, "channel", {"channelId": "12"})
    guild.change_voice_state.assert_awaited_once_with(channel=target, self_deaf=True)


@pytest.mark.asyncio
async def test_channel_change_is_refused_without_permission_or_channel():
    service, bot, _player = make(current=track("A"))
    bot.guilds[0].voice_channels.append(other_channel(speak=False))
    with pytest.raises(PanelError, match="missing_permission"):
        await service.handle(1, "channel", {"channelId": "12"})
    with pytest.raises(PanelError, match="channel_missing"):
        await service.handle(1, "channel", {"channelId": "13"})


@pytest.mark.asyncio
async def test_label_is_kept_per_server_and_state_survives_without_redis():
    service, bot, _player = make(current=track("A"))
    assert (await service.handle(1, "state", {}))["label"] == "cover"
    await service.handle(1, "label", {"value": "server"})
    assert (await service.handle(1, "state", {}))["label"] == "server"
    with pytest.raises(PanelError, match="invalid_mode"):
        await service.handle(1, "label", {"value": "cat"})
    bot.playlist_service._redis.hget = AsyncMock(side_effect=RedisError)
    assert (await service.handle(1, "state", {}))["label"] == "cover"
