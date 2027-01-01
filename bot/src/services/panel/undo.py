"""Takes back the last change of the queue."""

from __future__ import annotations

import time
import uuid
from typing import Any, Dict, Optional

import discord

from src.services import seats
from src.services.panel.common import ADDING, UNDO_SECONDS
from src.services.panel_errors import PanelError as PanelError
from src.utils.part import Part


class Undo(Part):
    """Takes back the last change of the queue."""

    # ------------------------------------------------------------------ undo
    @staticmethod
    def _moment(player: Any) -> Dict[str, Any]:
        return {"queue": list(player.queue), "current": player.current, "position": int(player.position or 0)}

    def _remember(self, guild_id: int, action: str, player: Any, before: Dict[str, Any]) -> Optional[str]:
        """Keep what the queue looked like. Returns the token for taking the last action back."""
        after = list(player.queue)
        # The first song starts at once, there is nothing to take back.
        if action in ADDING and not before["current"]:
            return None
        if action != "stop" and [id(track) for track in after] == [id(track) for track in before["queue"]]:
            return None
        token = uuid.uuid4().hex
        self._undo[seats.place(guild_id)] = {**before, "token": token, "action": action, "after": after, "until": time.monotonic() + UNDO_SECONDS}
        return token

    async def _restore(self, guild: discord.Guild, data: Dict[str, Any]) -> None:
        """Take the last change of the queue back, without touching what happened to it since."""
        entry = self._undo.get(seats.place(guild.id))
        if entry is None or entry["token"] != data.get("undo") or entry["until"] < time.monotonic():
            raise PanelError("undo_gone")
        player = self._player(guild)
        del self._undo[seats.place(guild.id)]
        now = list(player.queue)
        old_ids, after_ids, now_ids = ({id(track) for track in tracks} for tracks in (entry["queue"], entry["after"], now))
        played = after_ids - now_ids
        queue = [track for track in entry["queue"] if id(track) not in played]
        queue += [track for track in now if id(track) not in old_ids and id(track) not in after_ids]
        stopped = entry["current"] if entry["action"] == "stop" else None
        if stopped is not None and player.current:
            queue.insert(0, stopped)
        player.queue[:] = queue
        if stopped is not None and not player.current:
            await player.play(stopped, start_time=0 if getattr(stopped, "is_stream", False) else entry["position"])
        await self._publish(player, "restored")
