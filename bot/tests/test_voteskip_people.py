"""Who may vote, and who skips at once."""

from unittest.mock import AsyncMock

import pytest

from src.commands.music.vote_view import VoteSkipView
from tests.voteskip_kit import BOT_ID, DJ_ROLE, Server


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
