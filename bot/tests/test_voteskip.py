"""/voteskip: more than half of the listeners decide, DJs and admins skip at once."""

import logging
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import discord
import pytest

from src.commands.music_controls import MusicControls, VoteSkipView
from src.events.music_events import MusicEvents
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


@pytest.mark.asyncio
@pytest.mark.parametrize("listeners, needed", [(1, 1), (2, 2), (3, 2), (4, 3), (5, 3)])
async def test_more_than_half_of_the_listeners_are_needed(tmp_path, listeners, needed):
    server = Server(tmp_path, *range(1, listeners + 1), bots=(BOT_ID, 98))
    for user in range(1, needed):
        await server.vote(user)
        assert server.player.skips == 0
    await server.vote(needed)
    assert server.player.skips == 1


@pytest.mark.asyncio
async def test_reply_is_public_and_shows_the_missing_votes(tmp_path):
    server = Server(tmp_path, 1, 2, 3, 4)
    answer = await server.vote(1)
    assert not answer.get("ephemeral")
    assert "2 more votes are needed." in answer["view"].embed.description
    assert answer["view"].skip_too.label == "Skip too"
    assert "1 more vote is needed." in (await server.vote(2))["view"].embed.description


@pytest.mark.asyncio
async def test_button_counts_and_skips(tmp_path):
    server = Server(tmp_path, 1, 2, 3, 4)
    view = (await server.vote(1))["view"]

    inter = await server.press(view, 2)
    assert "1 more vote is needed." in inter.response.edit_message.await_args.kwargs["view"].embed.description
    inter = await server.press(view, 3)
    assert server.player.skips == 1
    answer = inter.response.edit_message.await_args.kwargs
    assert answer["view"].embed.title == "Skipped" and not answer["view"].children


@pytest.mark.asyncio
async def test_nobody_votes_twice(tmp_path):
    server = Server(tmp_path, 1, 2, 3)
    view = (await server.vote(1))["view"]
    answer = await server.vote(1, locale="de")
    assert answer["ephemeral"] is True
    assert "Du hast schon abgestimmt." in answer["view"].embed.description
    inter = await server.press(view, 1)
    assert inter.response.send_message.await_args.kwargs["ephemeral"] is True
    assert server.player.skips == 0


@pytest.mark.asyncio
async def test_votes_count_for_the_current_song_only(tmp_path):
    server = Server(tmp_path, 1, 2, 3)
    view = (await server.vote(1))["view"]
    await server.player.skip()
    inter = await server.press(view, 2)
    assert inter.response.edit_message.await_args.kwargs["view"].children == []
    assert inter.followup.send.await_args.kwargs["ephemeral"] is True
    await server.vote(2)
    assert server.player.skips == 1  # only the one above


@pytest.mark.asyncio
async def test_a_repeated_song_starts_without_votes(tmp_path):
    """The queue on repeat plays the same track object again."""
    server = Server(tmp_path, 1, 2, 3)
    await server.vote(1)
    server.player.store("suppress_next_announcement", True)
    events = SimpleNamespace(bot=server.bot)
    await MusicEvents.on_track_start(events, SimpleNamespace(player=server.player, track=server.player.current))
    await server.vote(2)
    assert server.player.skips == 0


@pytest.mark.asyncio
async def test_votes_of_people_who_left_do_not_count(tmp_path):
    server = Server(tmp_path, 1, 2, 3)
    await server.vote(1)
    server.channel.voice_states = {user: object() for user in (2, 3, 4, BOT_ID)}
    await server.vote(2)
    assert server.player.skips == 0


@pytest.mark.asyncio
async def test_only_listeners_vote(tmp_path):
    server = Server(tmp_path, 1)
    answer = await server.vote(2)
    assert answer["text"] == "Join my voice channel to vote." and answer["delete_after"] == 10
    assert server.player.skips == 0


@pytest.mark.asyncio
@pytest.mark.parametrize("rights", [{"roles": [DJ_ROLE]}, {"admin": True}])
async def test_djs_and_admins_skip_at_once(tmp_path, rights):
    server = Server(tmp_path, 1, 2, 3, 4)
    await server.vote(1, **rights)
    assert server.player.skips == 1
    assert server.bot.dj_permissions.recent_actions(1)[-1]["action"] == "skip"


@pytest.mark.asyncio
async def test_without_dj_roles_everyone_votes(tmp_path):
    """Then ``has_access`` is true for everyone, and nobody would ever have to vote."""
    server = Server(tmp_path, 1, 2, 3, dj_role=False)
    await server.vote(1)
    assert server.player.skips == 0
    await server.vote(2)
    assert server.player.skips == 1
    assert server.bot.dj_permissions.recent_actions(1)[-1]["action"] == "voteskip"


@pytest.mark.asyncio
async def test_unknown_accounts_are_looked_up_once(tmp_path):
    server = Server(tmp_path, 1, 2, 3, 4)
    await server.vote(1)
    await server.vote(2)
    server.guild.query_members.assert_awaited_once()


@pytest.mark.asyncio
async def test_failed_lookup_counts_everyone_as_a_listener(tmp_path):
    server = Server(tmp_path, 1, 2, bots=(BOT_ID, 98))
    server.guild.query_members.side_effect = TimeoutError
    assert "1 more vote is needed." in (await server.vote(1))["view"].embed.description


@pytest.mark.asyncio
async def test_simultaneous_votes_skip_one_song(tmp_path):
    """The player still shows the old song while it switches."""
    server = Server(tmp_path, 1)
    nested = []

    async def slow_skip():
        server.player.skips += 1
        if not nested:
            nested.append(True)
            await server.vote(1)

    server.player.skip = slow_skip
    await server.vote(1)
    assert server.player.skips == 1


@pytest.mark.asyncio
async def test_failed_skip_keeps_the_votes(tmp_path):
    server = Server(tmp_path, 1)
    skip = server.player.skip
    server.player.skip = AsyncMock(side_effect=RuntimeError)
    with pytest.raises(RuntimeError):
        await server.vote(1)
    server.player.skip = skip
    await server.vote(1)
    assert server.player.skips == 1


@pytest.mark.asyncio
async def test_nothing_to_skip(tmp_path):
    server = Server(tmp_path, 1)
    server.player.current, server.player.is_playing = None, False
    assert (await server.vote(1))["text"] == "Nothing is playing right now."
    server.player = None
    assert (await server.vote(1))["text"] == "I'm not in a voice channel."


@pytest.mark.asyncio
async def test_button_text_follows_the_server_language(tmp_path):
    server = Server(tmp_path, 1, 2)
    assert VoteSkipView(server.cog, server.player.current, "de").skip_too.label == "Auch überspringen"
