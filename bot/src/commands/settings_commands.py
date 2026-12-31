from __future__ import annotations

from typing import Any, List, Optional, TYPE_CHECKING

import discord
from discord import app_commands
from discord.ext import commands

from src.utils.cards import card, plain
from src.utils.command_info import SET_UP, about
from src.utils.embeds import EmbedFactory
from src.utils.i18n import AUTOMATIC, language_for, languages, mark, t, tn

if TYPE_CHECKING:
    from src.services.server_settings_service import ServerSettingsService

MSG_GUILD_ONLY = mark("This command only works on a server.")
MSG_MEMBER_UNKNOWN = mark("I couldn't find you on this server. Please try again.")
MSG_NOT_SAVED = mark("I couldn't save this. Please try again later.")



def language_choices() -> List[Any]:
    # Discord takes 25 choices.
    online = [app_commands.Choice(name=name, value=code) for code, name in languages().items()]
    return [app_commands.Choice(name="Automatic", value=AUTOMATIC), *online][:25]


class SettingsCommands(commands.Cog):
    """Slash commands to manage control-panel settings from Discord."""

    help_area = mark("Settings")
    help_place = 100

    def __init__(self, bot: commands.Bot) -> None:
        self.bot = bot

    def offer_languages(self) -> None:
        """A language can come online while the bot is running."""
        self.language._params["language"].choices = language_choices()

    settings = app_commands.Group(name="settings", description="Change the settings of this server.")

    def _settings_service(self) -> Optional[ServerSettingsService]:
        return getattr(self.bot, "server_settings", None)

    def _ensure_manage_guild(self, inter: discord.Interaction) -> Optional[str]:
        lang = language_for(inter)
        if not inter.guild:
            return t(MSG_GUILD_ONLY, lang)
        member = inter.guild.get_member(inter.user.id) if isinstance(inter.user, discord.User) else inter.user
        if not isinstance(member, discord.Member):
            return t(MSG_MEMBER_UNKNOWN, lang)
        if member.guild_permissions.manage_guild or member.guild_permissions.administrator:
            return None
        return t("You need the `Manage Server` permission for this.", lang)

    async def _prepare_settings_update(self, inter: discord.Interaction) -> Optional[tuple[EmbedFactory, ServerSettingsService]]:
        lang = language_for(inter)
        if not inter.guild:
            await inter.response.send_message(view=plain(t(MSG_GUILD_ONLY, lang)), ephemeral=True)
            return None

        factory = EmbedFactory(inter.guild.id, lang)
        error = self._ensure_manage_guild(inter)
        if error:
            await inter.response.send_message(view=card(factory.error(error)), ephemeral=True)
            return None

        service = self._settings_service()
        if not service:
            await inter.response.send_message(
                view=card(factory.error(t("I can't reach the settings right now. Please try again later.", lang))), ephemeral=True
            )
            return None

        await inter.response.defer(ephemeral=True)
        return factory, service

    @settings.command(name="queue-limit", description="Set how many songs fit in the queue.")
    @app_commands.describe(limit="Number of songs, up to 100 on the Free plan")
    async def queue_limit(self, inter: discord.Interaction, limit: app_commands.Range[int, 50, 50000]) -> None:
        prep = await self._prepare_settings_update(inter)
        if not prep:
            return
        factory, service = prep
        state = await service.update_settings(inter.guild.id, {"queueLimit": limit})
        if not state:
            await inter.followup.send(view=card(factory.error(t(MSG_NOT_SAVED, factory.lang))), ephemeral=True)
            return

        val = state.settings.get("queueLimit", limit)
        applied = int(val) if isinstance(val, (int, float, str)) else limit
        lang = factory.lang
        embed = factory.success(
            t("Queue length saved", lang),
            tn("Up to **{count}** song fits in the queue.", "Up to **{count}** songs fit in the queue.", applied, lang),
        )
        embed.add_field(name=t("Plan", lang), value=state.tier.capitalize(), inline=True)
        if applied != limit:
            embed.add_field(
                name=t("Note", lang),
                value=t("Your plan doesn't allow more, so I used the highest number possible.", lang),
                inline=False,
            )
        await inter.followup.send(view=card(embed), ephemeral=True)

    @settings.command(name="collaborative", description="Choose whether everyone may add songs.")
    @app_commands.describe(enabled="Yes: people without a DJ role may add songs too")
    async def collaborative(self, inter: discord.Interaction, enabled: bool) -> None:
        prep = await self._prepare_settings_update(inter)
        if not prep:
            return
        factory, service = prep
        state = await service.update_settings(inter.guild.id, {"collaborativeQueue": enabled})
        if not state:
            await inter.followup.send(view=card(factory.error(t(MSG_NOT_SAVED, factory.lang))), ephemeral=True)
            return

        lang = factory.lang
        if state.settings.get("collaborativeQueue"):
            status = t("Everyone may add songs now.", lang)
        else:
            status = t("Only DJs may add songs now.", lang)
        embed = factory.success(t("Saved", lang), status)
        embed.add_field(name=t("Plan", lang), value=state.tier.capitalize(), inline=True)
        await inter.followup.send(view=card(embed), ephemeral=True)

    @settings.command(name="language", description="Choose the language I use on this server.",
                      extras=about(topic=SET_UP, place=1, words="language sprache deutsch english", example="English"))
    @app_commands.describe(language="Automatic follows the language that each person uses in Discord")
    @app_commands.choices(language=language_choices())
    async def language(self, inter: discord.Interaction, language: app_commands.Choice[str]) -> None:
        if (error := self._ensure_manage_guild(inter)) is not None:
            await inter.response.send_message(view=plain(error), ephemeral=True)
            return
        assert inter.guild is not None
        await self.bot.profile_manager.update(inter.guild.id, language=language.value)  # type: ignore[attr-defined]

        # Answer in the language that applies from now on.
        lang = language_for(inter)
        if language.value == AUTOMATIC:
            text = t(
                "I answer each person in the language of their Discord. "
                "Messages for everyone use the language of the server.",
                lang,
            )
        else:
            text = t("I speak {language} on this server now.", lang, language=languages()[language.value])
        embed = EmbedFactory(inter.guild.id, lang).success(t("Language saved", lang), text)
        await inter.response.send_message(view=card(embed), ephemeral=True)


async def setup(bot: commands.Bot) -> None:
    await bot.add_cog(SettingsCommands(bot))
