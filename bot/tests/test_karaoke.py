"""Singing along."""

from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest

from src.services import karaoke_service
from tests.discover_kit import world

# ------------------------------------------------------------------ karaoke
LINES = {"lines": [{"timestamp": 1000 * at, "text": text} for at, text in ((1, "One"), (4, "Two"), (8, "Three"), (12, "Four"), (16, "Five"))], "provider_url": "https://lrclib.net/songs/1"}

def test_karaoke_shows_the_line_that_is_sung():
    text = karaoke_service.lines_text(LINES["lines"], 4100, "en")
    assert text.splitlines()[:4] == ["-# One", "## Two", "Three", "Four"]
    assert karaoke_service.lines_text(LINES["lines"], 0, "en").startswith("## 🎵")
    assert karaoke_service.wait_until_next(LINES["lines"], 4100) == pytest.approx(3.4, abs=0.6)
    assert karaoke_service.wait_until_next(LINES["lines"], 2000) == karaoke_service.GAP_SECONDS


@pytest.mark.asyncio
async def test_karaoke_follows_the_song_and_ends_with_it(world, monkeypatch):
    world.bot.lyrics_service = SimpleNamespace(fetch=AsyncMock(return_value=LINES))
    steps = []

    async def sleep(_seconds):
        steps.append(world.text.text())
        world.player.position += 4_000
        if len(steps) == 3:
            world.player.current = None

    monkeypatch.setattr(karaoke_service.asyncio, "sleep", sleep)
    world.player.position = 4_100
    karaoke = karaoke_service.Karaoke(world.bot)
    assert await karaoke.start(world.player, world.text, "en")
    await karaoke._tasks[1]
    assert "## Two" in steps[0] and "## Three" in steps[1] and "## Four" in steps[2]
    assert world.text.messages == {}


@pytest.mark.asyncio
async def test_karaoke_without_lyrics(world):
    world.bot.lyrics_service = SimpleNamespace(fetch=AsyncMock(return_value=None))
    assert not await karaoke_service.Karaoke(world.bot).start(world.player, world.text, "en")
    assert world.text.messages == {}


@pytest.mark.asyncio
async def test_nobody_sees_the_answer_of_a_quiz(tmp_path):
    from src.services.panel_errors import PanelError
    from src.services.queue_sync_service import QueueSyncService
    from tests.panel_service_kit import make, track

    service, _bot, player = make(current=track("Secret"))
    player.store("quiz", object())
    assert "Secret" not in str(await service.handle(1, "state", {}))
    await service.on_track_start(SimpleNamespace(track=track("Secret"), player=player))
    assert await service.stored_history(1) == []
    with pytest.raises(PanelError, match="nothing_playing"):
        await service.handle(1, "lyrics", {})
    names = [name for name in dir(QueueSyncService) if "build" in name or "snapshot" in name or "serial" in name]
    assert names, "the snapshot for the website has moved"
