"""/help: five buttons, the areas, a search and the guide."""

from types import SimpleNamespace
from unittest.mock import AsyncMock

import discord
import pytest
import pytest_asyncio
from discord.ext import commands

from src.commands.help_commands import GUIDE_URL
from src.utils import i18n


@pytest_asyncio.fixture
async def cog():
    bot = commands.Bot(command_prefix="!", intents=discord.Intents.none(), help_command=None)
    for path in sorted((i18n.SOURCE_DIR / "commands").glob("*_*.py")):
        if path.stem != "__init__":
            await bot.load_extension(f"src.commands.{path.stem}")
    yield bot.get_cog("HelpCommands")
    await bot.close()


def interaction(locale="en-US"):
    return SimpleNamespace(client=SimpleNamespace(), guild=None, locale=locale, guild_locale=locale,
                           response=SimpleNamespace(send_message=AsyncMock(), edit_message=AsyncMock(), send_modal=AsyncMock()))


async def open_help(cog, locale="en-US"):
    inter = interaction(locale)
    await cog.help.callback(cog, inter)
    return inter.response.send_message.await_args.kwargs


@pytest.mark.asyncio
async def test_the_first_page(cog):
    answer = await open_help(cog, "de")
    view = answer["view"]
    rows = {}
    for item in view.children:
        rows.setdefault(item.row, []).append(item)
    assert len(rows[0]) == 5 and all(isinstance(item, discord.ui.Button) for item in rows[0])
    assert GUIDE_URL == "https://vectobeat.uplytech.de/guide" and GUIDE_URL in [getattr(item, "url", None) for item in view.children]
    [areas] = [item for item in view.children if isinstance(item, discord.ui.Select)]
    assert len(areas.options) <= 25
    assert len(view.to_components()) <= 5 and answer["ephemeral"] is True


@pytest.mark.asyncio
async def test_the_buttons_name_commands_that_exist(cog):
    view = (await open_help(cog))["view"]
    known = {name for _category, name, _text in cog._entries("en")}
    for button in [item for item in view.children if item.row == 0]:
        inter = interaction()
        await button.callback(inter)
        embed = inter.response.edit_message.await_args.kwargs["embed"]
        names = [field.name.split(" <")[0] for field in embed.fields]
        assert names and set(names) <= known, names


@pytest.mark.asyncio
@pytest.mark.parametrize("wish, locale, command", [
    ("skip this song", "en-US", "/skip"), ("lauter machen", "de", "/volume"), ("Song wiederholen", "de", "/loop"), ("radio hören", "de", "/radio"),
    ("save my songs as a playlist", "en-US", "/playlist save"), ("make it louder", "en-US", "/volume"), ("Lieblingssongs", "de", "/favorites list"),
])
async def test_the_search_understands_plain_words(cog, wish, locale, command):
    assert command in [name for _category, name, _text in cog.search(wish, i18n.match_language(locale))][:3]


@pytest.mark.asyncio
async def test_the_search_window(cog):
    view = (await open_help(cog))["view"]
    [search] = [item for item in view.children if getattr(item, "custom_id", "") == "vb:help:search"]
    inter = interaction()
    await search.callback(inter)
    modal = inter.response.send_modal.await_args.args[0]
    assert type(modal).__name__ == "SearchModal" and modal.title == "What do you want to do?"
    modal.wish._value = "qqqq zzzz"
    inter = interaction()
    await modal.on_submit(inter)
    assert "found nothing" in inter.response.edit_message.await_args.kwargs["embed"].description
