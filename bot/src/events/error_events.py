"""Global command error handling."""

import traceback

import discord
from discord import app_commands
from discord.ext import commands

from src.utils.embeds import EmbedFactory
from src.utils.exceptions import UserFacingError
from src.utils.i18n import language_for, t
from src.utils.permissions import PERMISSION_LABELS, permission_label


class ErrorEvents(commands.Cog):
    """Log unexpected errors and surface friendly messages to users."""

    def __init__(self, bot: commands.Bot) -> None:
        self.bot = bot

    async def cog_load(self) -> None:
        """Errors of slash commands are not an event, the command tree calls one handler."""
        self._previous_handler = self.bot.tree.on_error
        self.bot.tree.error(self.on_tree_error)

    async def cog_unload(self) -> None:
        self.bot.tree.on_error = self._previous_handler  # type: ignore[method-assign]

    async def on_tree_error(
        self,
        interaction: discord.Interaction,
        error: app_commands.AppCommandError
    ) -> None:
        """Global error handler for app commands (slash commands)."""
        bot_logger = getattr(self.bot, "logger", None)
        # Whatever a command raises arrives wrapped in a CommandInvokeError.
        cause = getattr(error, "original", error)
        expected = isinstance(cause, (UserFacingError, app_commands.MissingPermissions))
        if bot_logger and not expected:
            bot_logger.error(
                "Unhandled app command error: %s",
                "".join(traceback.format_exception(type(error), error, error.__traceback__)),
            )
        try:
            await self._reply(interaction, self._message(cause, language_for(interaction)))
        except Exception as exc:
            if bot_logger:
                bot_logger.debug("Suppressed error sending the error message: %s", exc)

    @staticmethod
    def _message(cause: BaseException, lang: str) -> str:
        """Return what the user gets to read."""
        if isinstance(cause, UserFacingError):
            return t(cause.message, lang)
        if isinstance(cause, app_commands.MissingPermissions):
            names = [permission_label(name, lang) for name in cause.missing_permissions if name in PERMISSION_LABELS]
            return t("You need this permission: {permissions}.", lang, permissions=", ".join(f"`{name}`" for name in names))
        return t("Something went wrong on my side. Please try again later.", lang)

    @staticmethod
    async def _reply(interaction: discord.Interaction, message: str) -> None:
        """Answer privately, whatever the command has sent before."""
        embed = EmbedFactory(getattr(interaction.guild, "id", None), language_for(interaction)).error(message)
        if not interaction.response.is_done():
            await interaction.response.send_message(embed=embed, ephemeral=True)
            return
        if interaction.response.type is discord.InteractionResponseType.deferred_channel_message:
            # The first follow-up takes over the "thinking" message and is as public as that one.
            waiting = await interaction.original_response()
            if waiting.flags.loading and not waiting.flags.ephemeral:
                await interaction.delete_original_response()
        await interaction.followup.send(embed=embed, ephemeral=True)


async def setup(bot: commands.Bot) -> None:
    """Entry point used by ``discord.ext.commands`` to register the cog."""
    await bot.add_cog(ErrorEvents(bot))
