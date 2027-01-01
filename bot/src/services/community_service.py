"""Bridge between our own Discord server and the community pages of the website (docs/community.md).

Every minute the bot asks the website what there is to do: a new question for the forum channel, an
idea to vote on, a role, a private message. What it has done it reports back. Answers from the threads,
votes and achievements go the other way at once.
"""

from __future__ import annotations

import asyncio
from typing import Any, Awaitable, Callable, Dict, Optional, Set

import aiohttp

from src.configs.sections.core import CommunityConfig
from src.configs.sections.services import ControlPanelAPIConfig
from src.services.community.asking import CommunityLink
from src.services.community.ideas import Ideas
from src.services.community.moderation import Moderation
from src.services.community.parties import Parties
from src.services.community.progress import Progress
from src.services.community.threads import Threads
from src.services.community.translators import TranslatorNews


class CommunityService(CommunityLink, Threads, Ideas, Moderation, TranslatorNews, Parties, Progress):
    def __init__(self, bot: Any, config: CommunityConfig, api: ControlPanelAPIConfig) -> None:
        self.bot = bot
        self.config = config
        self.api = api
        self._session: Optional[aiohttp.ClientSession] = None
        self._tasks: Set[asyncio.Task[Any]] = set()
        self._parties: Set[str] = set()
        # Servers on which music has played since the last report.
        self._active: Set[int] = set()
        self._errands: Dict[str, Callable[[Any, Dict[str, Any]], Awaitable[Optional[int]]]] = {
            "thread": self._new_thread,
            "reply": self._reply,
            "idea": self._new_idea,
            "idea-votes": self._change_idea,
            "idea-done": self._idea_done,
            "event": self._event,
            "article": self._article,
            "role": self._role,
            "removed": self._removed,
            "delete": self._delete,
            "support-answer": self._support_answer,
            "support-note": self._support_note,
            "translations": self._translations,
            "translator": self._translator,
        }

    # ------------------------------------------------------------------ lifecycle
    async def start(self) -> None:
        # Questions of the website about one person.
        self.bot.panel.stats.personal.update({
            "home-member": self.home_member,
            "people-songs": self.people_songs,
            "my-favorites": self.my_favorites,
        })
        if not self.api.enabled or not self.api.base_url or self._session:
            return
        self._session = aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=max(5, self.api.timeout_seconds)))
        if client := getattr(self.bot, "lavalink", None):
            client.add_event_hooks(self)
        self._later(self._loop())

    async def close(self) -> None:
        for task in list(self._tasks):
            task.cancel()
        if self._session:
            await self._session.close()
            self._session = None
