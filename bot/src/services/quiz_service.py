"""A music quiz: a piece of a song, four titles to choose from, points for the quick ones.

The player has ``quiz`` set meanwhile. Whatever would show the title (player message, status, history,
website) looks at it first. The music from before comes back at the end. Points are only kept in memory.
"""

from __future__ import annotations

import asyncio
import logging
import random
import re
from collections import Counter
from typing import Any, Dict, List, Optional

import discord

from src.utils.cards import card, CardView, plain
from src.utils.embeds import EmbedFactory
from src.utils.i18n import language_for, t, tn

ANSWER_SECONDS = 20.0
REVEAL_SECONDS = 6.0
CHOICES = 4
# After so many rounds without any answer nobody is playing any more.
SILENT_ROUNDS = 3
SHOWN = 10
QUIET = discord.AllowedMentions.none()
EXTRAS = re.compile(r"\s*[(\[][^)\]]*\b(?:official|video|audio|lyrics?|visuali[sz]er|hd|hq|4k|remaster(?:ed)?)\b[^)\]]*[)\]]", re.IGNORECASE)

logger = logging.getLogger("VectoBeat.Quiz")


def tidy_title(title: Any) -> str:
    """Leave out "(Official Video)" and the like."""
    text = str(title or "")
    return " ".join(EXTRAS.sub("", text).split()) or text


def playable(tracks: List[Any]) -> List[Any]:
    """Return songs with different titles that have a length."""
    found: Dict[str, Any] = {}
    for track in tracks:
        if not getattr(track, "is_stream", False) and int(track.duration or 0) >= 60_000:
            found.setdefault(tidy_title(track.title).lower(), track)
    return list(found.values())


class Quiz:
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


class QuizView(CardView):
    """The titles to choose from. What somebody picks stays private until the end of the round."""

    def __init__(self, quiz: Quiz) -> None:
        super().__init__(timeout=ANSWER_SECONDS + 5)
        for place, title in enumerate(quiz.choices):
            self.add_item(QuizButton(quiz, place, tidy_title(title)[:80]))


class QuizButton(discord.ui.Button[Any]):
    def __init__(self, quiz: Quiz, place: int, title: str) -> None:
        super().__init__(label=title, style=discord.ButtonStyle.primary, row=place)
        self.quiz, self.place = quiz, place

    async def callback(self, interaction: Any) -> None:
        lang = language_for(interaction)
        result = await self.quiz.guess(interaction.user.id, self.place)
        text = {
            "counted": t("Your answer counts: {answer}", lang, answer=str(self.label)),
            "again": t("You have already answered. The first answer counts.", lang),
            "late": t("Too late, this round is over.", lang),
        }[result]
        await interaction.response.send_message(view=plain(text), ephemeral=True)
