"""A music quiz: a piece of a song, four titles to choose from, points for the quick ones.

The player has ``quiz`` set meanwhile. Whatever would show the title (player message, status, history,
website) looks at it first. The music from before comes back at the end. Points are only kept in memory.
"""

from __future__ import annotations

import asyncio
import random
from collections import Counter
from typing import Any, Dict, List, Optional

import discord

from src.services.quiz.buttons import QuizView
from src.services.quiz.common import ANSWER_SECONDS, CHOICES, QUIET, REVEAL_SECONDS, SHOWN, SILENT_ROUNDS, logger
from src.services.quiz.music import QuizMusic
from src.services.quiz.titles import tidy_title
from src.utils.cards import card
from src.utils.embeds import EmbedFactory
from src.utils.i18n import t, tn


class Quiz(QuizMusic):
    def __init__(self, bot: Any, player: Any, channel: Any, songs: List[Any], *, rounds: int, lang: str) -> None:
        self.bot, self.player, self.channel, self.lang = bot, player, channel, lang
        self.songs = songs
        self.rounds = min(rounds, len(songs))
        self.points: Counter[int] = Counter()
        self.song: Any = None
        self.choices: List[str] = []
        self.answers: Dict[int, int] = {}
        # Changes with every round, so that a late click does not count for the next song.
        self.answer_id: Optional[int] = None
        self._over = asyncio.Event()
        self._restore = True

    def end(self, *, restore: bool = True) -> None:
        """Stop the quiz. Without ``restore`` the music from before does not come back."""
        self._restore = restore
        self._over.set()

    async def guess(self, user_id: int, choice: int) -> str:
        """Note an answer. Returns ``counted``, ``again`` or ``late``. Only the first one counts."""
        if self.answer_id is None:
            return "late"
        if user_id in self.answers:
            return "again"
        self.answers[user_id] = choice
        return "counted"

    async def _wait(self, seconds: float) -> bool:
        """Wait. Returns False if the quiz was ended meanwhile."""
        try:
            await asyncio.wait_for(self._over.wait(), seconds)
        except asyncio.TimeoutError:
            return True
        return False

    async def run(self) -> None:
        player = self.player
        track, queue, loop = player.current, list(player.queue), player.loop
        paused, position = bool(player.paused), int(player.position or 0)
        player.store("quiz", self)
        player.queue.clear()
        player.loop = 0
        try:
            await self._play_rounds()
        finally:
            self.answer_id = None
            wishes = list(player.queue)
            player.loop = loop
            if self._restore:
                player.queue[:] = [*queue, *wishes]
            await self._music_back(track if self._restore else None, position, paused)
        if self.points or not self._over.is_set():
            await self._send(view=card(self._ranking()))

    async def _play_rounds(self) -> None:
        silent = 0
        picked = random.sample(self.songs, self.rounds)  # NOSONAR: a game, not a secret
        for number, song in enumerate(picked, 1):
            await self._ask(number, song)
            silent = 0 if self.answers else silent + 1
            if self._over.is_set() or silent >= SILENT_ROUNDS or not await self._wait(REVEAL_SECONDS):
                return

    async def _ask(self, number: int, song: Any) -> None:
        """Play a piece of the song, collect the answers and say what it was."""
        self.song, self.answers = song, {}
        others = [entry for entry in self.songs if entry is not song]
        titles = [str(entry.title) for entry in random.sample(others, min(CHOICES - 1, len(others)))]  # NOSONAR
        self.choices = [str(song.title), *titles]
        random.shuffle(self.choices)  # NOSONAR
        duration = int(song.duration)
        latest = max(0, duration - int((ANSWER_SECONDS + REVEAL_SECONDS + 10) * 1000))
        start = min(latest, int(duration * random.uniform(0.15, 0.4)))  # NOSONAR
        if self.player.paused:
            await self.player.set_pause(False)
        await self.player.play(song, start_time=start)

        factory = EmbedFactory(self.player.guild_id, self.lang)
        title = t("Round {number} of {count}", self.lang, number=number, count=self.rounds)
        question = tn("Which song is this? You have {count} second.", "Which song is this? You have {count} seconds.", int(ANSWER_SECONDS), self.lang)
        view = QuizView(self)
        message = await self._send(view=card(factory.primary(title, question), view))
        self.answer_id = number
        await self._wait(ANSWER_SECONDS)
        self.answer_id = None
        view.stop()
        right = [user for user, choice in self.answers.items() if self.choices[choice] == str(song.title)]
        for place, user in enumerate(right):
            self.points[user] += 1 if place else 2
        if right:
            who = t("Right: {people}. The fastest gets 2 points.", self.lang, people=", ".join(f"<@{user}>" for user in right[:SHOWN]))
        else:
            who = t("Nobody knew it.", self.lang)
        name = discord.utils.escape_markdown(tidy_title(song.title))
        text = f"{t('That was **{song}** by {artist}.', self.lang, song=name, artist=discord.utils.escape_markdown(str(song.author)))}\n{who}"
        if message:
            try:
                await self.channel.get_partial_message(message.id).edit(view=card(factory.primary(title, text)))
            except discord.HTTPException as exc:
                logger.debug("Answer of a quiz not shown: %s", exc)

    async def _send(self, **parts: Any) -> Any:
        try:
            return await self.channel.send(silent=True, allowed_mentions=QUIET, **parts)
        except discord.HTTPException as exc:
            logger.warning("Quiz message not sent in guild %s: %s", self.player.guild_id, exc)
            self.end()
            return None

    def _ranking(self) -> discord.Embed:
        factory = EmbedFactory(self.player.guild_id, self.lang)
        lines = [
            f"`{place}` <@{user}> — {tn('{count} point', '{count} points', points, self.lang)}"
            for place, (user, points) in enumerate(self.points.most_common(SHOWN), 1)
        ]
        return factory.success(t("The quiz is over", self.lang), "\n".join(lines) or t("Nobody has points this time.", self.lang))
