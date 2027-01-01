"""The list of commands comes from the running bot: /help, website and Control Panel follow every change by themselves."""

from types import SimpleNamespace
from unittest.mock import AsyncMock

import discord
import pytest
import pytest_asyncio
from discord import app_commands
from discord.ext import commands

from src.utils import command_info, command_names, i18n
from src.utils import language_files
from src.utils import command_feed
from src.utils.command_topics import PLAY, about
from src.utils.command_feed import CommandLinks


@pytest.fixture(autouse=True)
def _no_numbers():
    yield
    command_names.numbers.clear()


@pytest_asyncio.fixture
async def bot():
    bot = commands.Bot(command_prefix="!", intents=discord.Intents.none(), help_command=None)
    for path in sorted((language_files.SOURCE_DIR / "commands").glob("*_*.py")):
        if path.stem != "__init__":
            await bot.load_extension(f"src.commands.{path.stem}")
    yield bot
    await bot.close()


class Bells(commands.Cog):
    """A command nobody has told the help about."""

    @app_commands.command(name="ring", description="Ring a bell.", extras=about(topic=PLAY, words="klingeln", example="twice", place=1))
    @app_commands.describe(times="How often")
    @app_commands.choices(tone=[app_commands.Choice(name="High", value="h"), app_commands.Choice(name="Low", value="l")])
    async def ring(self, interaction: discord.Interaction, tone: str, times: app_commands.Range[int, 1, 5] = 1) -> None:
        """Ring."""

    @app_commands.command(name="silent", description="No extras at all.")
    @app_commands.default_permissions(ban_members=True)
    async def silent(self, interaction: discord.Interaction) -> None:
        """Nothing."""


def named(bot, name):
    return next((entry for entry in command_info.all_commands(bot.tree) if entry.name == name), None)


@pytest.mark.asyncio
async def test_a_new_command_appears_and_leaves_by_itself(bot):
    before = command_feed.version(command_feed.reference(bot.tree))
    await bot.add_cog(Bells())
    ring = named(bot, "ring")
    assert ring.usage == "/ring <tone> [times]" and ring.topic is PLAY and ring.area
    assert ring.parameters[0].choices == ("High", "Low") and (ring.parameters[1].lowest, ring.parameters[1].highest) == (1, 5)
    assert named(bot, "silent").topic is None and named(bot, "silent").needs == ("ban_members",)
    assert ["Ban Members"] in [entry["needs"] for entry in command_feed.reference(bot.tree)]
    assert command_feed.version(command_feed.reference(bot.tree)) != before

    help_cog = bot.get_cog("HelpCommands")
    inter = SimpleNamespace(client=SimpleNamespace(), guild=None, locale="en-US", guild_locale="en-US", response=SimpleNamespace(send_message=AsyncMock()))
    await help_cog.help.callback(help_cog, inter, "ring")
    page = inter.response.send_message.await_args.kwargs["view"].embed
    assert "How often" in str(page.to_dict()) and "1 to 5" in str(page.to_dict()) and "High, Low" in str(page.to_dict())
    assert "ring" in [entry.name for entry in help_cog.search("klingeln", "de")]

    await bot.remove_cog("Bells")
    assert named(bot, "ring") is None and not help_cog.search("klingeln", "de")


@pytest.mark.asyncio
async def test_the_website_gets_everything_but_team_commands(bot):
    public = command_feed.reference(bot.tree)
    names = [entry["name"] for entry in public]
    assert "/play" in names and "/playlist save" in names and "/playlist" not in names
    assert not [name for name in names if name.split()[0] in ("/chaos", "/scaling")]
    assert not [entry for entry in public if entry["description"].startswith("Team only")]
    volume = next(entry for entry in public if entry["name"] == "/volume")
    assert (volume["parameters"][0]["min"], volume["parameters"][0]["max"]) == (0, 200)
    assert volume["translations"]["de"][volume["description"]] != volume["description"]
    assert "v" in volume["chatNames"]


@pytest.mark.asyncio
async def test_everybody_sees_what_they_can_use(bot):
    entries = command_info.all_commands(bot.tree)
    member = [entry.name for entry in command_info.usable(entries, discord.Permissions(connect=True), True)]
    boss = [entry.name for entry in command_info.usable(entries, discord.Permissions(manage_guild=True), True)]
    alone = [entry.name for entry in command_info.usable(entries, None, False)]
    assert "play" in member and "musicchannel create" not in member and "musicchannel create" in boss
    assert "dj add-role" not in member and "dj add-role" in boss and "dj show" in member
    assert "quiz start" not in alone and "favorites list" in alone


@pytest.mark.asyncio
async def test_commands_can_be_tapped(bot):
    links = CommandLinks(bot.tree)
    bot.tree.fetch_commands = AsyncMock(return_value=[SimpleNamespace(name="playlist", id=7)])
    assert links.show(named(bot, "playlist save")) == "**/playlist save**"
    await links.refresh()
    await links.refresh()
    assert links.show(named(bot, "playlist save")) == "</playlist save:7>"
    assert links.show(named(bot, "playlist save"), "de") == "</playlist speichern:7>"
    assert bot.tree.fetch_commands.await_count == 1


@pytest.mark.asyncio
async def test_every_command_of_the_bot_has_a_named_area(bot):
    known = i18n._catalogues["de"]
    missing = sorted({entry.area for entry in command_info.all_commands(bot.tree) if entry.area not in known})
    assert not missing


@pytest.mark.asyncio
async def test_the_feed_for_the_website_follows_the_bot(bot):
    from src.services.status_api_service import StatusAPIService

    service = StatusAPIService.__new__(StatusAPIService)
    service.bot, service._commands_known, service._commands_loaded = bot, ([], ""), None
    first, mark_before = service._command_reference()
    assert first and service._command_reference()[0] is first
    await bot.add_cog(Bells())
    after, mark_after = service._command_reference()
    assert "/ring" in [entry["name"] for entry in after] and mark_after != mark_before
