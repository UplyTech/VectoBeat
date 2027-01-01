"""Help, search and lyrics as a chat message."""

from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import discord
import pytest
from tests.prefix_commands_kit import chat, track


@pytest.mark.asyncio
async def test_search_offers_songs_to_pick(chat):
    answers = await chat.write("!search Queen")
    view = answers[-1].parts["view"]
    assert [option.label for option in view.children[0].options] == ["One", "Two"]

    controls = chat.bot.get_cog("MusicControls")
    controls._player = AsyncMock(return_value=None)
    view.children[0]._values = ["1"]
    press = SimpleNamespace(
        client=chat.bot, guild=chat.guild, user=MagicMock(spec=discord.Member, id=8), locale="en-US", guild_locale="en-US",
        response=SimpleNamespace(defer=AsyncMock()),
    )
    resolve = controls._resolve = AsyncMock()
    controls._player.return_value = chat.player
    resolve.return_value = SimpleNamespace(load_type="track", tracks=[track("Two")])
    press.followup = SimpleNamespace(send=AsyncMock())
    await view.children[0].callback(press)
    resolve.assert_awaited_once_with("https://music.test/Two")
    assert chat.player.queue[-1].title == "Two"


@pytest.mark.asyncio
async def test_lyrics(chat):
    chat.bot.lyrics_service = MagicMock(fetch=AsyncMock(return_value=None), snippet=MagicMock(return_value="▶ La"))
    assert "no lyrics" in chat.text(await chat.write("!lyrics"))
    chat.player.store("lyrics_payload", {"lines": []})
    assert "▶ La" in chat.text(await chat.write("!lyrics"))
    chat.player.is_playing = False
    assert "Nothing is playing" in chat.text(await chat.write("!lyrics"))


# ------------------------------------------------------------------ help
@pytest.mark.asyncio
async def test_help(chat):
    chat.configure("starter", customPrefix="?")
    answers = await chat.write("?help")
    assert "`?play`" in chat.text(answers)
    pages = answers[-1].parts["view"].pages
    page = pages[-1].description
    assert "?search" in page and "?volume, ?vol, ?v" in page and "Set the volume" in page
    assert "?seek <position>" in chat.text(await chat.write("?help seek"))
    assert "no command called" in chat.text(await chat.write("?help nonsense"))


@pytest.mark.asyncio
async def test_slash_help_leaves_the_prefix_out_when_it_is_off(chat):
    chat.configure(prefixEnabled=False)
    inter = SimpleNamespace(client=chat.bot, guild=chat.guild, locale="en-US", guild_locale="en-US",
                            response=SimpleNamespace(send_message=AsyncMock()))
    cog = chat.bot.get_cog("HelpCommands")
    await cog.help.callback(cog, inter)
    answer = inter.response.send_message.await_args.kwargs
    assert "`!" not in answer["view"].embed.description
    assert all("**!" not in page.description for page in answer["view"].pages)
