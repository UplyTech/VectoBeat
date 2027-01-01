"""Values that several files of this folder share."""

import logging
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import discord
import pytest_asyncio
from discord.ext import commands

from src.app import intents
from src.configs.sections.services import ControlPanelAPIConfig
from src.services.dj_permission_service import DJPermissionManager
from src.services.profile_service import GuildProfileManager
from src.services.server_settings.states import GuildSettingsState
from src.services.server_settings_service import ServerSettingsService

BOT_ID = 99
DJ_ROLE = 500
EXTENSIONS = ("commands.music_controls", "commands.queue_commands", "commands.connection_commands",
              "commands.help_commands", "events.error_events", "events.prefix_events")

class Player:
    guild_id = 1
    channel_id = 10
    is_playing = is_connected = True
    paused = False
    volume = 100
    loop = 0
    position = 0

    def __init__(self):
        self.current = track("Song")
        self.queue = [track("Next"), track("Later")]
        self.data = {}
        self.skip, self.stop, self.seek, self.play = AsyncMock(), AsyncMock(), AsyncMock(), AsyncMock()

    def store(self, key, value):
        self.data[key] = value

    def fetch(self, key, default=None):
        return self.data.get(key, default)

    def add(self, entry):
        self.queue.append(entry)

    async def set_volume(self, level):
        self.volume = level

    async def set_pause(self, paused):
        self.paused = paused


def track(title):
    return SimpleNamespace(title=title, author="Artist", duration=200_000, uri=f"https://music.test/{title}",
                           identifier=title, source_name="youtube")


class Chat:
    """A server with one text channel and the real commands."""

    def __init__(self, bot, tmp_path):
        self.bot = bot
        self.player = Player()
        bot.logger = logging.getLogger("test")
        bot.lavalink = SimpleNamespace(
            player_manager=SimpleNamespace(get=lambda _guild: self.player, players={}),
            node_manager=SimpleNamespace(available_nodes=[object()]),
            get_tracks=AsyncMock(return_value=SimpleNamespace(load_type="search", tracks=[track("One"), track("Two")])),
        )
        bot.dj_permissions = DJPermissionManager(tmp_path / "dj.json")
        bot.profile_manager = GuildProfileManager(path=tmp_path / "profiles.json")
        settings = ServerSettingsService(ControlPanelAPIConfig(enabled=True, base_url="https://vectobeat.test", api_key="k"))
        self.state = GuildSettingsState("free", {}, None)
        settings.get_settings = AsyncMock(side_effect=lambda _guild: self.state)
        bot.server_settings = settings
        self.configure()
        self.sent = []
        self.rights = discord.Permissions.all()
        self.channel = MagicMock(spec=discord.TextChannel, id=20)
        self.channel.permissions_for = lambda _member: self.rights
        self.channel.typing = AsyncMock()
        self.channel.send = AsyncMock(side_effect=self._send)
        self.guild = SimpleNamespace(
            id=1, shard_id=0, preferred_locale="en-US", me=object(), voice_client=object(),
            get_member=lambda _user: None, get_role=lambda role: SimpleNamespace(mention=f"<@&{role}>"),
        )

    def configure(self, tier="free", **settings):
        self.state = self.bot.server_settings._state_from_payload({"tier": tier, "settings": settings})

    async def _send(self, content=None, **parts):
        answer = SimpleNamespace(id=100 + len(self.sent), content=parts["view"].text, parts=parts, edit=AsyncMock(), delete=AsyncMock())
        self.sent.append(answer)
        return answer

    async def write(self, content, *, roles=(), admin=False, bot=False, webhook_id=None):
        author = MagicMock(spec=discord.Member, id=7, bot=bot, display_name="Tim")
        author.guild_permissions = discord.Permissions(administrator=admin, manage_guild=admin)
        author.roles = [SimpleNamespace(id=role) for role in roles]
        author.voice = SimpleNamespace(channel=SimpleNamespace(id=10))
        message = MagicMock(spec=discord.Message, id=50, content=content, author=author, guild=self.guild,
                            channel=self.channel, webhook_id=webhook_id, created_at=discord.utils.utcnow())
        message.is_system.return_value = False
        before = len(self.sent)
        await self.bot.get_cog("PrefixEvents").on_message(message)
        return self.sent[before:]

    @staticmethod
    def text(answers):
        """Return everything the user can read in the last answer."""
        embed = answers[-1].parts["view"].embed
        fields = [f"{field.name} {field.value}" for field in embed.fields] if embed else []
        return "\n".join(filter(None, (answers[-1].content, embed and embed.title, embed and embed.description, *fields)))


@pytest_asyncio.fixture
async def chat(tmp_path):
    intents = discord.Intents(guilds=True, guild_messages=True, message_content=True)
    bot = commands.Bot(command_prefix=commands.when_mentioned, intents=intents, help_command=None)
    bot._connection.user = SimpleNamespace(id=BOT_ID)
    server = Chat(bot, tmp_path)
    for extension in EXTENSIONS:
        await bot.load_extension(f"src.{extension}")
    yield server
    await bot.close()
