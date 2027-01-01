"""Greeting songs of single people."""

from __future__ import annotations

from typing import Any, Dict

from src.services.greeting_service import GAME_CONSENT
from src.services.panel_errors import PanelError
from src.utils.part import Part


class RulePeople(Part):
    """Greeting songs of single people."""

    # ------------------------------------------------------------------ what a person has chosen
    async def person(self, data: Dict[str, Any]) -> Dict[str, Any]:
        """Return the own greeting and whether the bot may see that a game starts."""
        user_id = self._user_id(data)
        return {
            "greeting": await self.greetings.get(user_id),
            "games": bool(await self._redis.hexists(GAME_CONSENT, str(user_id))),
            "seesGames": self.sees_games,
        }

    async def choose(self, data: Dict[str, Any]) -> Dict[str, Any]:
        """Allow or forbid the bot to react to games, or remove the own greeting."""
        user_id = self._user_id(data)
        if data.get("games") is True:
            await self._redis.hset(GAME_CONSENT, str(user_id), "1")
        elif data.get("games") is False:
            await self._redis.hdel(GAME_CONSENT, str(user_id))
            self._playing = {key: game for key, game in self._playing.items() if key[1] != user_id}
        if data.get("greeting") is False:
            await self.greetings.clear(user_id)
        self._players = (0.0, set())
        return await self.person(data)

    async def forget(self, data: Dict[str, Any]) -> Dict[str, Any]:
        return await self.choose({**data, "games": False, "greeting": False})

    @staticmethod
    def _user_id(data: Dict[str, Any]) -> int:
        value = str(data.get("actorId") or "")
        if not value.isdigit():
            raise PanelError("invalid_value", 400)
        return int(value)

    # ------------------------------------------------------------------ what happens on the server
    async def joined(self, guild: Any, channel: Any, user_id: int) -> None:
        """Somebody has come into a voice channel."""
        for rule in await self._active(guild.id, "join"):
            if rule["then"] == "greeting":
                await self.greetings.greet(guild, channel, user_id)
            elif channel != getattr(guild, "afk_channel", None):
                await self._music(guild, rule, channel)
