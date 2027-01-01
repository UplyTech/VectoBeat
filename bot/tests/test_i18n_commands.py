"""Translated slash commands and the tools for translators."""

import json
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import discord
import pytest
from discord import app_commands
from discord.ext import commands

from src.commands.settings_commands import SettingsCommands
from src.services.profile_service import GuildProfileManager
from src.utils import command_names, command_translator, language_files, translation_checks, translation_keys
from tests.i18n_kit import _interaction, catalogues


# ------------------------------------------------------------------ slash commands
@pytest.mark.asyncio
async def test_commands_reach_discord_in_german():
    bot = commands.Bot(command_prefix="!", intents=discord.Intents.none())
    for path in (language_files.SOURCE_DIR / "commands").glob("*_*.py"):
        if path.stem != "__init__":
            await bot.load_extension(f"src.commands.{path.stem}")
    translator = command_translator.CommandTranslator()
    seen = []

    def check(entry):
        if "description" in entry and entry["description"] != "…":
            assert len(entry["description"]) <= 100
            assert len(entry["description_localizations"]["de"]) <= 100
            assert command_names.is_valid(entry["name_localizations"]["de"]), entry["name"]
            assert set(entry["name_localizations"]) == {"de"}, "only languages that are online"
            assert "en-US" not in entry["description_localizations"]
            seen.append(entry["name"])
        said = [option.get("name_localizations", {}).get("de", option["name"]) for option in entry.get("options", [])]
        assert len(said) == len(set(said)), entry["name"]
        for child in [*entry.get("options", []), *entry.get("choices", [])]:
            check(child)

    for command in bot.tree.get_commands():
        check(await command.get_translated_payload(bot.tree, translator))
    assert {"play", "settings", "language", "query"} <= set(seen)
    await bot.close()


@pytest.mark.asyncio
async def test_too_long_command_text_is_not_sent(catalogues):
    """Discord would reject the whole sync."""
    catalogues["de"]["Play"] = "x" * 101
    context = app_commands.TranslationContext(app_commands.TranslationContextLocation.command_description, MagicMock())
    translator = command_translator.CommandTranslator()
    assert await translator.translate(app_commands.locale_str("Play"), discord.Locale.german, context) is None


@pytest.mark.asyncio
async def test_language_command_stores_the_choice(tmp_path):
    inter = _interaction()
    inter.client.profile_manager.path = tmp_path / "profiles.json"
    inter.user = MagicMock(spec=discord.Member)
    inter.user.guild_permissions = discord.Permissions(manage_guild=True)
    inter.response = SimpleNamespace(send_message=AsyncMock())
    cog = SettingsCommands(inter.client)
    german = next(choice for choice in cog.language._params["language"].choices if choice.name == "Deutsch")

    await cog.language.callback(cog, inter, german)

    embed = inter.response.send_message.await_args.kwargs["view"].embed
    assert embed.description == "Auf diesem Server spreche ich jetzt Deutsch."
    restarted = GuildProfileManager(path=inter.client.profile_manager.path)
    await restarted.start()
    assert restarted.get(1).language == "de"


# ------------------------------------------------------------------ tools for translators
def test_template_keeps_existing_translations(monkeypatch, tmp_path):
    monkeypatch.setattr(translation_checks, "LOCALES_DIR", Path(tmp_path))
    (tmp_path / "fr.json").write_text(json.dumps({"Queue": "File d'attente"}), "utf-8")
    assert translation_checks.main(["template", "fr"]) == 0
    texts = json.loads((tmp_path / "fr.json").read_text("utf-8"))
    assert set(texts) == {language_files.NAME_KEY, *translation_keys.collect_keys()}
    assert {key: value for key, value in texts.items() if value} == {"Queue": "File d'attente"}


def test_check_reports_problems(catalogues, capsys):
    catalogues["de"]["Page {page} of {pages}"] = "Seite {page}"
    assert translation_checks.main(["check"]) == 1
    output = capsys.readouterr().out
    assert "missing: Queue" in output
    assert "placeholders differ: Page {page} of {pages}" in output
    assert "no longer used: Hi {name}" in output
