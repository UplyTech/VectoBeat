"""Gives Discord the names and texts of the slash commands in every language."""

from __future__ import annotations

from typing import Optional

import discord
from discord import app_commands
from discord.app_commands import TranslationContextLocation as Location

from src.utils import command_names, command_links
from src.utils.i18n import _find, match_language, names_are_used, names_of
from src.utils.translation_reports import _report
from src.utils.language_files import ENGLISH
from src.utils.translation_checks import MAX_COMMAND_TEXT


# ------------------------------------------------------------------ slash commands
class CommandTranslator(app_commands.Translator):
    """Names, descriptions and choices of the slash commands. What Discord would refuse stays English."""

    NAMES = (Location.command_name, Location.group_name, Location.parameter_name)

    async def translate(
        self, string: app_commands.locale_str, locale: discord.Locale, context: app_commands.TranslationContextTypes
    ) -> Optional[str]:
        language = match_language(locale)
        if language is None or language == ENGLISH:
            return None
        if context.location in self.NAMES:
            return self._name(string.message, language, context)
        translated = _find(language, string.message)
        if translated and context.location is not Location.choice_name:
            translated = command_links.write_plain(translated, names_of(language))
        if translated and len(translated) > MAX_COMMAND_TEXT:
            _report(language, string.message, f"longer than {MAX_COMMAND_TEXT} characters")
            return None
        return translated or None

    def _name(self, english: str, language: str, context: app_commands.TranslationContextTypes) -> Optional[str]:
        key = command_links.key_of(context.location, context.data)
        if key is not None:
            return names_of(language).get(key)
        # A context menu may have capitals and spaces.
        menu = _find(language, english) if names_are_used() else None
        return menu if menu and len(menu) <= command_names.MAX_NAME else None
