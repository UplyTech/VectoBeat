"""Bridge between our own Discord server and the community pages of the website (docs/community.md).

Every minute the bot asks the website what there is to do: a new question for the forum channel, an
idea to vote on, a role, a private message. What it has done it reports back. Answers from the threads,
votes and achievements go the other way at once.
"""

from __future__ import annotations

import asyncio
import logging
from collections import Counter
from datetime import datetime, timezone
from typing import Any, Awaitable, Callable, Dict, List, Optional, Set

import aiohttp
import discord
import lavalink

from src.configs.schema import CommunityConfig, ControlPanelAPIConfig
from src.services.bot_options import option
from src.services.listening_stats_service import CONSENT, evening_of
from src.services.panel_errors import PanelError
from src.utils.cards import card, CardView, plain
from src.utils.embeds import EmbedFactory
from src.utils.i18n import guild_language, mark, t
from src.utils.legal_links import WEBSITE_URL
from src.views.community_view import AchievementView, ForumChoiceView, IdeaView
from src.views.support_view import AnswerView

logger = logging.getLogger("VectoBeat.Community")

POLL_SECONDS = 60.0
# Sums of a server are sent at most this often, and only after music has played.
PROGRESS_EVERY = 30
PEOPLE_AT_ONCE = 100
CONNECT_AHEAD = 20.0
PARTIES_AT_ONCE = 5
# Songs between three and six in the morning.
NIGHT_HOURS = ("3", "4", "5")
QUIET = discord.AllowedMentions.none()
METALS = {"bronze": mark("Bronze"), "silver": mark("Silver"), "gold": mark("Gold"), "platinum": mark("Platinum")}
NOTES = {
    "access": mark("Our support would like to look into the Control Panel of **{server}** to help you. It is only possible if you allow it there, and you decide for how long."),
    "always-on": mark("The bot now stays around the clock on **{server}**, also when nobody is in the channel. That holds until plans go on sale."),
    "always-off": mark("The bot does not stay around the clock on **{server}**. If something changes, just ask again."),
}
TRANSLATOR = {
    "in": mark("You now translate VectoBeat into **{language}** with us. Thank you! In the Control Panel you find every text that is still open."),
    "out": mark("This time it did not work out with **{language}**. You can still send suggestions on the website, or sign up again later."),
}
STATES = {
    "open": mark("Open"),
    "planned": mark("Planned"),
    "building": mark("Being built"),
    "done": mark("Done"),
    "declined": mark("Declined"),
}


def short(text: Any, limit: int) -> str:
    value = str(text or "")
    return value if len(value) <= limit else f"{value[: limit - 2].rstrip()} …"


class CommunityService:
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

    def _later(self, work: Awaitable[Any]) -> None:
        task = asyncio.ensure_future(work)
        self._tasks.add(task)
        task.add_done_callback(self._tasks.discard)

    @property
    def home(self) -> Any:
        return self.bot.get_guild(self.config.guild_id) if self.config.guild_id else None

    async def ask(self, action: str, **data: Any) -> Optional[Dict[str, Any]]:
        """Send something to the website. None means that it did not work."""
        if not self._session:
            return None
        headers = {"Authorization": f"Bearer {self.api.api_key}"} if self.api.api_key else {}
        url = f"{self.api.base_url.rstrip('/')}/api/bot/community"
        try:
            async with self._session.post(url, json={"action": action, **data}, headers=headers) as answer:
                body = await answer.json(content_type=None)
                if answer.status < 400 and isinstance(body, dict):
                    return body
                logger.warning("The website refused %s: %s %s", action, answer.status, (body or {}).get("error") if isinstance(body, dict) else "")
        except (aiohttp.ClientError, asyncio.TimeoutError, ValueError) as exc:
            logger.warning("The website did not answer %s: %r", action, exc)
        return None

    async def _loop(self) -> None:
        await self.bot.wait_until_ready()
        turn = 0
        while True:
            await asyncio.sleep(POLL_SECONDS)
            turn += 1
            try:
                # Only the process that serves our own server does the errands.
                if self.home:
                    await self.poll()
                if turn % PROGRESS_EVERY == 0:
                    await self.report_progress()
            except Exception:
                logger.exception("Community work failed")

    # ------------------------------------------------------------------ errands
    async def poll(self) -> None:
        answer = await self.ask("poll")
        if not answer:
            return
        for errand in answer.get("errands") or []:
            work = self._errands.get(errand.get("kind"))
            try:
                message_id = await work(self.home, errand["data"]) if work else None
            except Exception as exc:
                # It comes again later, a few times. The others must not wait for it.
                logger.warning("Errand %s failed: %r", errand.get("kind"), exc)
                continue
            await self.ask("done", id=errand["id"], messageId=str(message_id or ""))
        for party in answer.get("parties") or []:
            if party["id"] not in self._parties:
                self._parties.add(party["id"])
                self._later(self._party(party))

    @staticmethod
    def _link(data: Dict[str, Any]) -> str:
        return f"{WEBSITE_URL}{data.get('path') or ''}"

    def _channel(self, home: Any, channel_id: Optional[int]) -> Any:
        return home.get_channel(channel_id) if channel_id else None

    async def _thread(self, thread_id: Any) -> Any:
        known = self.home.get_thread(int(thread_id))
        return known or await self.bot.fetch_channel(int(thread_id))

    async def _tell(self, user_id: Any, **parts: Any) -> None:
        """Write a private message. Who has closed them simply gets none."""
        try:
            user = await self.bot.fetch_user(int(user_id))
            await user.send(**parts)
        except (discord.Forbidden, discord.NotFound) as exc:
            logger.info("Private message not delivered: %s", exc)

    async def _new_thread(self, home: Any, data: Dict[str, Any]) -> Optional[int]:
        """A question from the website becomes a thread. The first message says what happens with answers."""
        channel = self._channel(home, self.config.forum_channel_id)
        if channel is None:
            return None
        lang = guild_language(self.bot, home)
        text = f"{short(data['body'], 1700)}\n\n[{t('Read it on the website', lang)}]({self._link(data)})"
        name = short(data["title"], 100)
        if isinstance(channel, discord.ForumChannel):
            thread = (await channel.create_thread(name=name, view=plain(text), allowed_mentions=QUIET)).thread
        else:
            message = await channel.send(view=plain(f"**{discord.utils.escape_markdown(name)}**\n{text}"), allowed_mentions=QUIET)
            thread = await message.create_thread(name=name)
        note = t(
            "Answers in this thread also appear in the forum on our website, without your name. "
            "If you want your name there, or do not want your answers there at all, press a button. "
            "If you delete an answer here, it goes there too.",
            lang,
        )
        await thread.send(view=plain(note, ForumChoiceView(lang)), silent=True)
        return int(thread.id)

    async def _reply(self, _home: Any, data: Dict[str, Any]) -> Optional[int]:
        thread = await self._thread(data["threadId"])
        lang = guild_language(self.bot, self.home)
        who = discord.utils.escape_markdown(data.get("name") or t("Somebody", lang))
        message = await thread.send(view=plain(f"{t('**{name}** in the forum:', lang, name=who)}\n{short(data['body'], 1800)}"), allowed_mentions=QUIET)
        return int(message.id)

    def _idea_embed(self, data: Dict[str, Any], lang: str) -> discord.Embed:
        embed = EmbedFactory(None, lang).primary(short(data["title"], 250), short(data["body"], 1500))
        embed.url = self._link(data)
        if data.get("status") != "open":
            state = t(STATES.get(str(data.get("status")), "Open"), lang)
            embed.add_field(name=state, value=short(data.get("reason"), 1000) or "\u200b", inline=False)
        return embed

    async def _new_idea(self, home: Any, data: Dict[str, Any]) -> Optional[int]:
        channel = self._channel(home, self.config.ideas_channel_id)
        if channel is None:
            return None
        lang = guild_language(self.bot, home)
        message = await channel.send(view=card(self._idea_embed(data, lang), IdeaView(data["ideaId"], int(data["votes"]), lang)), allowed_mentions=QUIET)
        return int(message.id)

    async def _change_idea(self, home: Any, data: Dict[str, Any]) -> None:
        channel = self._channel(home, self.config.ideas_channel_id)
        if channel is None or not data.get("messageId"):
            return
        lang = guild_language(self.bot, home)
        over = data["status"] in ("done", "declined")
        try:
            await channel.get_partial_message(int(data["messageId"])).edit(
                content=None, embeds=[],  # an idea from before Components V2 still has an embed
                view=card(self._idea_embed(data, lang), None if over else IdeaView(data["ideaId"], int(data["votes"]), lang))
            )
        except discord.NotFound:
            return

    async def _idea_done(self, home: Any, data: Dict[str, Any]) -> None:
        lang = guild_language(self.bot, home)
        text = t("You suggested **{idea}**. It is there now.", lang, idea=discord.utils.escape_markdown(data["title"]))
        if data.get("reason"):
            text += f"\n\n{short(data['reason'], 600)}"
        await self._tell(data["userId"], view=card(EmbedFactory(None, lang).success(t("Your idea is done", lang), text)))

    async def _event(self, home: Any, data: Dict[str, Any]) -> Optional[int]:
        channel = self._channel(home, self.config.events_channel_id)
        if channel is None:
            return None
        lang = guild_language(self.bot, home)
        stamp = int(datetime.fromisoformat(data["startsAt"]).timestamp())
        lines = [f"<t:{stamp}:F> (<t:{stamp}:R>)", short(data.get("body"), 1000)]
        if data["kind"] == "party":
            lines.append(t("On this evening many servers hear the same playlist at the same time. Whoever runs a server can sign it up on the website.", lang))
        view = CardView()
        view.add_item(discord.ui.Button(label=t("Take part", lang) if data["kind"] == "party" else t("More about it", lang), url=self._link(data)))
        message = await channel.send(view=card(EmbedFactory(None, lang).primary(short(data["title"], 250), "\n\n".join(filter(None, lines))), view), allowed_mentions=QUIET)
        return int(message.id)

    async def _article(self, home: Any, data: Dict[str, Any]) -> Optional[int]:
        """A new article of the blog, in the language of our server."""
        channel = self._channel(home, self.config.blog_channel_id)
        if channel is None:
            return None
        lang = guild_language(self.bot, home)
        words = data["texts"].get(lang) or data["texts"]["en"]
        embed = EmbedFactory(None, lang).primary(short(words["title"], 250), short(words["excerpt"], 1000))
        embed.url = self._link(data)
        embed.set_image(url=words["picture"])
        view = CardView()
        view.add_item(discord.ui.Button(label=t("Read the article", lang), url=self._link(data)))
        message = await channel.send(view=card(embed, view), allowed_mentions=QUIET)
        return int(message.id)

    async def _role(self, home: Any, data: Dict[str, Any]) -> None:
        role = home.get_role(self.config.roles.get(str(data["role"]), 0))
        if role is None:
            return
        try:
            member = await home.fetch_member(int(data["userId"]))
        except discord.NotFound:  # no longer on our server
            return
        await (member.add_roles if data.get("on") else member.remove_roles)(role, reason="VectoBeat community")

    async def _removed(self, home: Any, data: Dict[str, Any]) -> None:
        lang = guild_language(self.bot, home)
        text = t(
            "We have taken this text off our website: **{title}**\nReason: {reason}\n\nIf you think that is wrong, write to us: {link}",
            lang, title=discord.utils.escape_markdown(short(data["title"], 120)), reason=short(data["reason"], 300), link=f"{WEBSITE_URL}/support-desk",
        )
        await self._tell(data["userId"], view=card(EmbedFactory(None, lang).warning(text)))

    async def _delete(self, _home: Any, data: Dict[str, Any]) -> None:
        try:
            thread = await self._thread(data["threadId"])
            if data.get("messageId"):
                await thread.get_partial_message(int(data["messageId"])).delete()
                return
            parent = thread.parent
            await thread.delete()
            # In a text channel the question itself stands outside of the thread, under the same ID.
            if parent is not None and not isinstance(parent, discord.ForumChannel):
                await parent.get_partial_message(thread.id).delete()
        except discord.NotFound:
            return

    # ------------------------------------------------------------------ support
    async def _support_answer(self, home: Any, data: Dict[str, Any]) -> None:
        """An answer of our team to a ticket that was opened on Discord."""
        lang = guild_language(self.bot, home)
        name = discord.utils.escape_markdown(data.get("name") or "VectoBeat")
        text = f"{t('**{name}** from our support answers:', lang, name=name)}\n\n{short(data['body'], 3800)}"
        user = await self.bot.fetch_user(int(data["userId"]))
        try:
            await user.send(view=card(EmbedFactory(None, lang).primary(short(data.get("subject") or t("Your question", lang), 250), text), AnswerView(data["ticketId"], lang)))
        except discord.Forbidden:
            # Private messages are closed. The team sees that in the ticket.
            await self.ask("ticket-undelivered", ticketId=data["ticketId"])

    async def _support_note(self, home: Any, data: Dict[str, Any]) -> None:
        lang = guild_language(self.bot, home)
        view = CardView()
        view.add_item(discord.ui.Button(label=t("Open the Control Panel", lang), url=self._link(data)))
        text = t(NOTES[data["note"]], lang, server=discord.utils.escape_markdown(data.get("server") or t("your server", lang)))
        await self._tell(data["userId"], view=card(EmbedFactory(None, lang).primary(t("From our support", lang), text), view))

    # ------------------------------------------------------------------ translators
    async def _translations(self, _home: Any, _data: Dict[str, Any]) -> None:
        await self.bot.translations.refresh()

    async def _translator(self, home: Any, data: Dict[str, Any]) -> None:
        """What became of a sign-up as a translator, with a few words from the team."""
        lang = guild_language(self.bot, home)
        text = t(TRANSLATOR["in" if data.get("on") else "out"], lang, language=str(data.get("language") or ""))
        if data.get("message"):
            text += f"\n\n>>> {discord.utils.escape_mentions(short(data['message'], 1000))}"
        view = CardView()
        view.add_item(discord.ui.Button(label=t("Open the translations", lang), url=self._link(data)))
        await self._tell(data["userId"], view=card(EmbedFactory(None, lang).primary(t("Your sign-up as a translator", lang), text), view))

    # ------------------------------------------------------------------ listening party
    async def _party(self, party: Dict[str, Any]) -> None:
        """Start the same playlist at the same second on every server that takes part and has listeners."""
        start = datetime.fromisoformat(party["startsAt"])
        limit = asyncio.Semaphore(PARTIES_AT_ONCE)

        async def wait(ahead: float) -> None:
            await asyncio.sleep(max(0.0, (start - datetime.now(timezone.utc)).total_seconds() - ahead))

        async def play(guild_id: int) -> None:
            guild = self.bot.get_guild(guild_id)
            if guild is None:
                return
            try:
                async with limit:
                    player = await self.bot.panel._connect(guild, None)
                await wait(0)
                busy = bool(player.current)
                if busy:
                    await self.bot.panel.handle(guild_id, "clear", {})
                await self.bot.panel.handle(guild_id, "play", {"query": party["url"]})
                if busy:
                    await self.bot.panel.handle(guild_id, "skip", {})
            except (PanelError, discord.DiscordException) as exc:
                logger.info("Listening party not started in guild %s: %r", guild_id, exc)
                return
            await self.ask("party-played", eventId=party["id"], guildId=str(guild_id))

        await wait(CONNECT_AHEAD)
        await asyncio.gather(*(play(int(guild_id)) for guild_id in party["guilds"]), return_exceptions=True)

    # ------------------------------------------------------------------ from Discord to the website
    def is_forum_thread(self, channel: Any) -> bool:
        return bool(self.config.forum_channel_id) and getattr(channel, "parent_id", None) == self.config.forum_channel_id

    async def thread_message(self, message: Any) -> str:
        """Pass an answer on. Returns what became of it."""
        answer = await self.ask(
            "reply", threadId=str(message.channel.id), messageId=str(message.id), userId=str(message.author.id),
            name=message.author.display_name, text=message.clean_content,
        )
        return str((answer or {}).get("state") or "failed")

    def message_deleted(self, message_id: int) -> None:
        self._later(self.ask("reply-deleted", messageId=str(message_id)))

    def forget_music(self, user_id: int) -> None:
        self._later(self.ask("forget-music", userId=str(user_id)))

    # ------------------------------------------------------------------ achievements
    @lavalink.listener(lavalink.events.TrackStartEvent)
    async def on_track_start(self, event: lavalink.events.TrackStartEvent) -> None:
        self._active.add(int(event.player.guild_id))

    async def server_sums(self, guild_id: int) -> Dict[str, int]:
        """What a server has heard so far, without anybody's ID."""
        stats = self.bot.panel.stats
        today = evening_of(datetime.now(timezone.utc), await stats.zone(guild_id))[0]
        months = await stats.months(guild_id, today)
        total, single, _first = await stats.merged(guild_id, [f"m:{month}" for month in months])
        counts: Counter[str] = total
        songs = [plays for field, plays in counts.items() if field.startswith("s:")]
        return {
            "songs": counts["n"],
            "hours": counts["ms"] // 3_600_000,
            "evenings": sum(1 for month in single for field in month if field.startswith("d:")),
            "artists": sum(1 for field in counts if field.startswith("a:")),
            "nightSongs": sum(plays for field, plays in counts.items() if field.startswith("h:") and field.split(":")[2] in NIGHT_HOURS),
            "repeats": max(songs, default=0),
            "newYear": sum(1 for month, sums in zip(months, single) if month.endswith("-12") and sums["d:31"]),
        }

    async def _people(self, guild_id: int) -> List[Dict[str, Any]]:
        """People who let their songs be counted and added some here this month."""
        stats = self.bot.panel.stats
        today = evening_of(datetime.now(timezone.utc), await stats.zone(guild_id))[0]
        listed = await stats._redis.hgetall(stats._key(guild_id, f"people:m:{today.isoformat()[:7]}"))
        people = []
        for user_id in list(listed)[:PEOPLE_AT_ONCE]:
            if await stats._redis.hexists(CONSENT, user_id):
                own = await stats.person({"actorId": user_id})
                people.append({"id": user_id, "songs": own["songs"], "favorites": own["favorites"], "servers": len(own["servers"])})
        return people

    async def report_progress(self) -> None:
        active, self._active = self._active, set()
        for guild_id in active:
            guild = self.bot.get_guild(guild_id)
            if guild is None:
                continue
            try:
                answer = await self.ask("progress", guildId=str(guild_id), server=await self.server_sums(guild_id), people=await self._people(guild_id))
                if answer and answer.get("news"):
                    await self.deliver(guild, answer["news"])
            except Exception:
                logger.exception("Achievements of guild %s not checked", guild_id)

    async def deliver(self, guild: Any, news: List[Dict[str, Any]]) -> None:
        """Tell people what they have won, the way the server wants it. The usual way is a private message."""
        choice = await option(self.bot, guild.id, "achievementNotice")
        if choice == "silent":
            return
        lang = guild_language(self.bot, guild)
        mine: Dict[Optional[str], List[str]] = {}
        for entry in news:
            title, how = (entry[part].get(lang) or entry[part]["en"] for part in ("title", "how"))
            metal = METALS.get(entry.get("metal") or "")
            line = f"**{title}**{f' ({t(metal, lang)})' if metal else ''}\n{how}"
            mine.setdefault(entry.get("userId"), []).append(line)
        for user_id, lines in mine.items():
            heading = t("New for you", lang) if user_id else t("New for {server}", lang, server=guild.name)
            text = "\n\n".join(lines[:8])
            view = AchievementView(lang, may_stop=bool(user_id) and choice == "private")
            if choice == "private":
                receiver = user_id or guild.owner_id
                if receiver:
                    await self._tell(receiver, view=card(EmbedFactory(None, lang).primary(heading, text), view))
                continue
            player = self.bot.lavalink.player_manager.get(guild.id)
            messages = self.bot.session.messages
            channel = messages.channel_for(player) if player else messages.music_channel(guild)
            if channel is None:
                continue
            if user_id:
                text = f"<@{user_id}>\n{text}"
            try:
                await channel.send(view=card(EmbedFactory(guild.id, lang).primary(heading, text), view), silent=True, allowed_mentions=QUIET)
            except discord.HTTPException as exc:
                logger.info("Achievement not shown in guild %s: %s", guild.id, exc)

    # ------------------------------------------------------------------ questions of the website
    async def home_member(self, data: Dict[str, Any]) -> Dict[str, Any]:
        """Is this person on our server, and with which roles that stand out in the member list?"""
        home = self.home
        user_id = self.bot.panel._user_id(data.get("actorId"))
        if home is None or not user_id:
            raise PanelError("bot_not_on_server", 404)
        try:
            member = home.get_member(user_id) or await home.fetch_member(user_id)
        except discord.NotFound:
            return {"member": False, "roles": []}
        except discord.HTTPException as exc:
            raise PanelError("discord_unreachable", 503) from exc
        roles = [role.name for role in sorted(member.roles, key=lambda role: -role.position) if role.hoist and not role.is_default() and not role.managed]
        return {"member": True, "roles": roles}

    async def people_songs(self, data: Dict[str, Any], now: Optional[datetime] = None) -> Dict[str, int]:
        """Songs of some people in this month over all servers. Who has not agreed to be counted is left out."""
        stats = self.bot.panel.stats
        now = now or datetime.now(timezone.utc)
        # The month begins with the evening of its first day, in the time zone of the server.
        months: Dict[str, str] = {}
        songs: Dict[str, int] = {}
        ids = data.get("ids")
        for user_id in (str(entry) for entry in (ids if isinstance(ids, list) else [])[:2000]):
            if not user_id.isdigit() or not await stats._redis.hexists(CONSENT, user_id):
                continue
            total = 0
            for key in await stats._redis.smembers(stats._index(int(user_id))):
                guild_id, _, month = key.removeprefix("panel:stats:").partition(":people:m:")
                if not month:
                    continue
                if guild_id not in months:
                    months[guild_id] = evening_of(now, await stats.zone(int(guild_id)))[0].isoformat()[:7]
                if month == months[guild_id]:
                    total += int(await stats._redis.hget(key, user_id) or 0)
            songs[user_id] = total
        return songs

    async def my_favorites(self, data: Dict[str, Any]) -> List[Dict[str, str]]:
        """The newest favourite songs, to pick some for the own profile."""
        user_id = self.bot.panel._user_id(data.get("actorId"))
        entries = await self.bot.favorites.all(user_id) if user_id else []
        return [{"title": str(entry["info"].get("title") or ""), "artist": str(entry["info"].get("author") or "")} for entry in entries[:100]]
