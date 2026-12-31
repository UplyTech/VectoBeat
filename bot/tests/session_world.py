"""A server with a text channel, a voice channel, music and the services around a session."""

import logging
from types import SimpleNamespace
from unittest.mock import AsyncMock

import discord

from src.services.dj_permission_service import DJPermissionManager
from src.services.favorites_service import Favorites
from src.services.initiative_service import Initiative
from src.services.profile_service import GuildProfileManager
from src.services.session_service import SessionService
from tests.fake_redis import FakeRedis
from tests.test_tone_and_errors import bot_with

BOT = 99


def http_error(kind=discord.HTTPException, status=400):
    return kind(SimpleNamespace(status=status, reason="no"), "no")


def song(title="Song", requester=7, duration=200_000, **more):
    return SimpleNamespace(
        title=title, author="Artist", duration=duration, uri=f"https://music.test/{title}", identifier=title, requester=requester,
        source_name="youtube", artwork_url="https://img.test/a.jpg", is_stream=False, track=f"enc-{title}", is_seekable=True, **more)


class Player:
    guild_id = 1

    def __init__(self):
        self.channel_id, self.text_channel_id = 10, 20
        self.current, self.queue = song(), [song("Two"), song("Three"), song("Four"), song("Five")]
        self.paused, self.volume, self.position, self.loop = False, 100, 50_000, 0
        self.is_connected = True
        self.data = {}
        self.stop, self.skip = AsyncMock(), AsyncMock()

    is_playing = property(lambda self: self.current is not None)

    def store(self, key, value):
        self.data[key] = value

    def fetch(self, key, default=None):
        return self.data.get(key, default)

    async def set_pause(self, paused):
        self.paused = paused

    async def set_volume(self, level):
        self.volume = level


class TextChannel:
    """Remembers which messages are there, like Discord."""

    def __init__(self, channel_id=20):
        self.id, self.guild, self.last_message_id = channel_id, None, None
        self.type = discord.ChannelType.text
        self.mention = f"<#{channel_id}>"
        self.messages, self.calls, self.fail = {}, [], {}
        self.rights = discord.Permissions.all()

    def permissions_for(self, _member):
        return self.rights

    async def send(self, content=None, **parts):
        view = parts.get("view")
        kind = "layout" if isinstance(view, discord.ui.LayoutView) else "embed" if getattr(view, "embed", None) else "text"
        content = content or getattr(view, "text", None)
        if error := self.fail.get(kind):
            raise error
        self.last_message_id = number = (self.last_message_id or 100) + 1
        self.messages[number] = {"content": content, **parts}
        self.calls.append(("send", kind))
        return SimpleNamespace(id=number, channel=self, delete=AsyncMock(side_effect=lambda **_: self.messages.pop(number, None)))

    def get_partial_message(self, number):
        async def edit(**parts):
            self.calls.append(("edit", number))
            if error := self.fail.get("edit"):
                raise error
            if number not in self.messages:
                raise http_error(discord.NotFound, 404)
            self.messages[number].update(parts, content=getattr(parts.get("view"), "text", None))

        async def delete(**_options):
            self.calls.append(("delete", number))
            self.messages.pop(number, None)
        return SimpleNamespace(id=number, edit=edit, delete=delete)

    def text(self, number=None):
        """Everything one can read in a message, the last one by default."""
        message = self.messages[number or max(self.messages)]
        found = [getattr(message.get("view"), "text", None) or ""]
        if embed := getattr(message.get("view"), "embed", None):
            found += [embed.title or "", embed.description or "", *(f"{field.name} {field.value}" for field in embed.fields)]
        if isinstance(message.get("view"), discord.ui.LayoutView):
            found += [item.content for item in message["view"].walk_children() if isinstance(item, discord.ui.TextDisplay)]
        return "\n".join(found)

    def buttons(self, number=None):
        view = self.messages[number or max(self.messages)].get("view")
        items = [getattr(item, "item", item) for item in view.walk_children()] if view else []
        return [item for item in items if isinstance(item, discord.ui.Button)]


class World:
    def __init__(self, tmp_path, tier="pro", people=(7,), **stored):
        self.bot = bot_with(tier, **stored)
        self.player = Player()
        self.text, self.music = TextChannel(20), TextChannel(21)
        self.voice = SimpleNamespace(
            id=10, name="Living room", type=discord.ChannelType.voice, edit=AsyncMock(),
            voice_states={user: object() for user in (*people, BOT)}, permissions_for=lambda _me: self.rights)
        self.rights = discord.Permissions.all()
        channels = {10: self.voice, 20: self.text, 21: self.music}
        self.voice_client = SimpleNamespace(disconnect=AsyncMock(), channel=self.voice)
        self.guild = SimpleNamespace(
            id=1, name="Friday Lounge", shard_id=0, preferred_locale="en-US", me=object(), voice_client=self.voice_client,
            get_channel=channels.get, get_member=lambda _user: None, get_role=lambda _role: None,
            query_members=AsyncMock(side_effect=self._people),
        )
        self.text.guild = self.music.guild = self.guild
        self.redis = FakeRedis()
        # This server has heard its first song long ago. tests/test_first_song.py takes that back.
        self.redis.keys["panel:stats:1:first-song"] = '{"title": "", "at": 0}'
        bot = self.bot
        bot.user, bot.logger = SimpleNamespace(id=BOT), logging.getLogger("test")
        bot.playlist_service = SimpleNamespace(_redis=self.redis)
        bot.get_guild = lambda guild_id: self.guild if guild_id == 1 else None
        bot.lavalink = SimpleNamespace(player_manager=SimpleNamespace(get=lambda _guild: self.player, players={1: self.player}))
        bot.profile_manager = GuildProfileManager(path=tmp_path / "profiles.json")
        bot.dj_permissions = DJPermissionManager(tmp_path / "dj.json")
        bot.panel = SimpleNamespace(_look_up=AsyncMock(return_value={7: {"name": "Kaya", "avatar": "https://img.test/kaya.png", "bot": False}}),
            rules=SimpleNamespace(joined=AsyncMock(), queue_ended=AsyncMock(return_value=False)))
        bot.favorites = Favorites(bot)
        bot.session = self.session = SessionService(bot)
        bot.initiative = Initiative(bot)

    async def _people(self, *, user_ids, **_options):
        return [SimpleNamespace(id=user, bot=user >= 90) for user in user_ids]

    def configure(self, tier="pro", **stored):
        self.bot.server_settings = bot_with(tier, **stored).server_settings
