"""The settings for adding and sorting, seen from the commands."""

from types import SimpleNamespace
from unittest.mock import AsyncMock

import discord
import pytest

from src.commands.music_controls import MusicControls
from src.commands.queue_commands import QueueCommands
from src.configs.schema import ControlPanelAPIConfig
from src.services.server_settings_service import GuildSettingsState, ServerSettingsService
from tests.test_voteskip import DJ_ROLE, Server


def song(title, minutes=3, requester=None):
    return SimpleNamespace(title=title, author="A", duration=minutes * 60_000, uri=None, identifier=title, source_name="youtube", requester=requester)


class Music(Server):
    """The server of the vote tests, with settings and the commands for the queue."""

    def __init__(self, tmp_path, *people, tier="pro", found=(), queue=(), **stored):
        super().__init__(tmp_path, *people)
        settings = ServerSettingsService(ControlPanelAPIConfig(enabled=False))
        settings.get_settings = AsyncMock(return_value=GuildSettingsState(tier, {"collaborativeQueue": True, "queueLimit": 100, **stored}, None))
        self.bot.server_settings = settings
        self.player.queue = list(queue)
        self.player.paused, self.player.position = False, 0
        self.player.add = self.player.queue.append
        self.player.current = song("Now")
        self.controls = MusicControls(self.bot)
        self.controls._player = AsyncMock(return_value=self.player)
        self.controls._resolve = AsyncMock(return_value=SimpleNamespace(load_type="track", tracks=list(found)))
        self.queue = QueueCommands(self.bot)

    async def play(self, user, **options):
        inter = self.interaction(user, **options)
        inter.response.defer = AsyncMock()
        inter.response.is_done = lambda: True
        inter.response.type = discord.InteractionResponseType.deferred_channel_message
        inter.original_response = AsyncMock(return_value=SimpleNamespace(flags=SimpleNamespace(loading=True, ephemeral=False)))
        inter.delete_original_response = AsyncMock()
        await self.controls.play.callback(self.controls, inter, "song")
        return inter.followup.send.await_args.kwargs

    async def run(self, name, user, *arguments, **options):
        inter = self.interaction(user, **options)
        await getattr(self.queue, name).callback(self.queue, inter, *arguments)
        return inter.response.send_message.await_args.kwargs

    @property
    def titles(self):
        return [entry.title for entry in self.player.queue]


@pytest.mark.asyncio
async def test_only_djs_add_songs(tmp_path):
    server = Music(tmp_path, 1, 2, found=[song("New")], addMode="dj")
    answer = await server.play(1)
    assert "DJ role" in (answer["embed"].description or answer["embed"].title)
    assert server.titles == []
    await server.play(1, roles=(DJ_ROLE,))
    assert server.titles == ["New"]


@pytest.mark.asyncio
async def test_the_listeners_vote_on_a_new_song(tmp_path):
    server = Music(tmp_path, 1, 2, 3, found=[song("New")], addMode="vote")
    answer = await server.play(1)
    assert "New" in answer["embed"].description and "1 more vote is needed." in answer["embed"].description
    assert server.titles == []
    await answer["view"].agree.callback(server.interaction(2))
    assert server.titles == ["New"]


@pytest.mark.asyncio
async def test_without_music_there_is_nobody_to_ask(tmp_path):
    server = Music(tmp_path, 1, 2, 3, found=[song("New")], addMode="vote")
    server.player.current, server.player.is_playing, server.player.play = None, False, AsyncMock()
    await server.play(1)
    assert server.titles == ["New"]


@pytest.mark.asyncio
async def test_long_songs_are_refused(tmp_path):
    server = Music(tmp_path, 1, found=[song("Mix", 60)], maxSongMinutes=15)
    answer = await server.play(1)
    assert "15 minutes" in answer["embed"].description
    assert server.titles == []


@pytest.mark.asyncio
async def test_one_person_may_only_have_so_many_songs(tmp_path):
    server = Music(tmp_path, 1, found=[song("Third")], queue=[song("a", requester=1), song("b", requester=1)], songsPerPerson=2)
    answer = await server.play(1)
    assert "2 songs" in answer["embed"].description
    assert server.titles == ["a", "b"]
    await server.play(1, roles=(DJ_ROLE,))
    assert server.titles == ["a", "b", "Third"]


@pytest.mark.asyncio
@pytest.mark.parametrize("mode, allowed", [("everyone", True), ("dj", False), ("auto", False)])
async def test_who_may_sort(tmp_path, mode, allowed):
    server = Music(tmp_path, 1, queue=[song("a"), song("b")], sortMode=mode)
    await server.run("remove", 1, 1)
    assert server.titles == (["b"] if allowed else ["a", "b"])


@pytest.mark.asyncio
@pytest.mark.parametrize("command, arguments, expected", [
    ("remove", (1,), ["b", "c"]), ("move", (1, 3), ["b", "c", "a"]), ("clear", (), []),
])
async def test_the_listeners_vote_on_the_order(tmp_path, command, arguments, expected):
    server = Music(tmp_path, 1, 2, 3, queue=[song("a"), song("b"), song("c")], sortMode="vote")
    answer = await server.run(command, 1, *arguments)
    assert server.titles == ["a", "b", "c"]
    await answer["view"].agree.callback(server.interaction(2))
    assert server.titles == expected


@pytest.mark.asyncio
async def test_a_song_that_has_gone_is_not_moved(tmp_path):
    server = Music(tmp_path, 1, 2, 3, queue=[song("a"), song("b")], sortMode="vote")
    answer = await server.run("move", 1, 1, 2)
    server.player.queue.pop(0)
    await answer["view"].agree.callback(server.interaction(2))
    assert server.titles == ["b"]
