"""Values that several files of this folder share."""

import logging
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import discord

from src.commands.music_controls import MusicControls
from src.services.dj_permission_service import DJPermissionManager

BOT_ID = 99
DJ_ROLE = 500

class Player:
    guild_id = 1
    channel_id = 10
    is_playing = True

    def __init__(self):
        self.current = SimpleNamespace(title="Song", author="Artist")
        self.queue = [SimpleNamespace(title="Next", author="Artist", duration=1000)]
        self.skips = 0
        self.data = {}

    def store(self, key, value):
        self.data[key] = value

    def fetch(self, key, default=None):
        return self.data.get(key, default)

    async def skip(self):
        self.skips += 1
        self.current = self.queue.pop(0) if self.queue else None


class Server:
    """A voice channel with people and bots. As in production, the member cache is empty."""

    def __init__(self, tmp_path, *people, bots=(BOT_ID,), dj_role=True):
        self.player = Player()
        self.bots = set(bots)
        self.channel = SimpleNamespace(id=10, voice_states={user: object() for user in (*people, *bots)})
        self.guild = SimpleNamespace(
            id=1, shard_id=0, preferred_locale="en-US",
            get_channel=lambda channel: self.channel if channel == 10 else None,
            get_member=lambda _user: None, get_role=lambda role: SimpleNamespace(mention=f"<@&{role}>"),
            query_members=AsyncMock(side_effect=self._query),
        )
        djs = DJPermissionManager(tmp_path / "dj.json")
        if dj_role:
            djs.config(1).roles = [DJ_ROLE]
        self.bot = SimpleNamespace(
            lavalink=SimpleNamespace(player_manager=SimpleNamespace(get=lambda _guild: self.player)),
            logger=logging.getLogger("test"), dj_permissions=djs, user=SimpleNamespace(id=BOT_ID),
            get_guild=lambda _guild: self.guild,
        )
        self.cog = MusicControls(self.bot)

    async def _query(self, *, user_ids, **_):
        return [SimpleNamespace(id=user, bot=user in self.bots) for user in user_ids]

    def interaction(self, user, *, roles=(), admin=False, locale="en-US"):
        member = MagicMock(spec=discord.Member, id=user)
        member.guild_permissions = discord.Permissions(administrator=admin)
        member.roles = [SimpleNamespace(id=role) for role in roles]
        return SimpleNamespace(
            client=self.bot, guild=self.guild, user=member, locale=locale, guild_locale="en-US",
            response=SimpleNamespace(send_message=AsyncMock(), edit_message=AsyncMock(), is_done=lambda: False),
            followup=SimpleNamespace(send=AsyncMock()), edit_original_response=AsyncMock(),
        )

    async def vote(self, user, **options):
        inter = self.interaction(user, **options)
        await self.cog.voteskip.callback(self.cog, inter)
        inter.response.send_message.assert_awaited_once()
        return shown(inter.response.send_message)

    async def press(self, view, user, **options):
        inter = self.interaction(user, **options)
        await view.skip_too.callback(inter)
        return inter


def shown(send):
    """Return what was sent. A short sentence for everybody has a ``text`` and goes away by itself."""
    call = send.await_args
    return {**call.kwargs, "text": call.kwargs["view"].text}
