"""Rules of a server in the form of a sentence: when this happens, then do that.

    When somebody joins the channel | the queue is empty | it is 22:00 | a game starts,
    then play their greeting | play a playlist | get quieter | play a mood.

The Control Panel writes them, the bot carries them out. They are stored as ``panel:rules:<server>``.
"""

from __future__ import annotations

import json
import time
from typing import Any, Dict, List, Set, Tuple

from src.services.greeting_service import Greetings
from src.services.rules.acting import RuleActing
from src.services.rules.common import KNOWN_SECONDS, _key
from src.services.rules.editing import RuleEditing
from src.services.rules.people import RulePeople


class Rules(RuleEditing, RulePeople, RuleActing):
    def __init__(self, panel: Any) -> None:
        self.panel = panel
        self.bot = panel.bot
        self.greetings = Greetings(self.bot)
        self.actions = {"rules": self.board, "rule-save": self.save, "rule-delete": self.delete}
        # These concern a person and not a server.
        self.personal = {"me-auto": self.person, "me-auto-set": self.choose, "me-auto-delete": self.forget}
        self._known: Dict[int, Tuple[float, List[Dict[str, Any]]]] = {}
        # Who has allowed the bot to see that a game starts, and what they play. Only kept in memory.
        self._players: Tuple[float, Set[int]] = (0.0, set())
        self._playing: Dict[Tuple[int, int], str] = {}

    @property
    def _redis(self) -> Any:
        return self.bot.playlist_service._redis

    @property
    def sees_games(self) -> bool:
        """Whether the owner of the bot has switched on the Presence Intent."""
        return bool(getattr(getattr(self.bot, "intents", None), "presences", False) is True)

    # ------------------------------------------------------------------ what the page shows
    async def of(self, guild_id: int) -> List[Dict[str, Any]]:
        """Return the rules in the order they were made. They are asked for whenever somebody joins, so they are kept a moment."""
        kept = self._known.get(guild_id)
        if kept and kept[0] > time.monotonic():
            return kept[1]
        rules = sorted((json.loads(row) for row in await self._redis.hvals(_key(guild_id))), key=lambda rule: (rule["made"], rule["id"]))
        self._known[guild_id] = (time.monotonic() + KNOWN_SECONDS, rules)
        return rules

    async def _active(self, guild_id: int, when: str) -> List[Dict[str, Any]]:
        found = [rule for rule in await self.of(guild_id) if rule["when"] == when and rule["enabled"]]
        # Rules come with Starter. After a change to Free they stay stored and rest.
        return found if found and await self.bot.server_settings.tier(guild_id) != "free" else []
