"""Brings the music from before back."""

from __future__ import annotations

from typing import Any

from src.services.quiz.common import logger
from src.utils.part import Part


class QuizMusic(Part):
    """Brings the music from before back."""

    async def _music_back(self, track: Any, position: int, paused: bool) -> None:
        player = self.player
        try:
            await player.stop()
            player.store("quiz", None)
            if track is not None:
                start = 0 if getattr(track, "is_stream", False) or position >= int(track.duration or 0) else position
                await player.play(track, **({"start_time": start} if start else {}))
                if paused:
                    await player.set_pause(True)
            elif player.queue and self._restore:
                await player.play()
            else:
                await self.bot.session.queue_ended(player)
        except Exception as exc:
            logger.warning("Music not restored after a quiz in guild %s: %r", player.guild_id, exc)
        finally:
            player.store("quiz", None)
