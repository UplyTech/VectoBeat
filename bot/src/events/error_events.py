"""Global command error handling."""

import traceback

import discord
from discord import app_commands
from discord.ext import commands

from src.utils.embeds import EmbedFactory
from src.utils.exceptions import UserFacingError
from src.utils.i18n import language_for, t
from src.utils.permissions import MEMBER_PERMISSION_LABELS, PERMISSION_LABELS, permission_label
from src.utils.replies import send_private, short_answer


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
            if isinstance(cause, UserFacingError):
                await short_answer(interaction, cause.message)
                return
            lang = language_for(interaction)
            factory = EmbedFactory(getattr(interaction.guild, "id", None), lang)
            await send_private(interaction, factory.error(self._message(cause, lang)))
        except Exception as exc:
            if bot_logger:
                bot_logger.debug("Suppressed error sending the error message: %s", exc)

    @staticmethod
    def _message(cause: BaseException, lang: str) -> str:
        """Return what the user gets to read."""
        if isinstance(cause, app_commands.MissingPermissions):
            names = [permission_label(name, lang) for name in cause.missing_permissions if name in {**PERMISSION_LABELS, **MEMBER_PERMISSION_LABELS}]
            return t("You need this permission: {permissions}.", lang, permissions=", ".join(f"`{name}`" for name in names))
        return t("Something went wrong on my side. Please try again later.", lang)


async def setup(bot: commands.Bot) -> None:
    """Entry point used by ``discord.ext.commands`` to register the cog."""
    await bot.add_cog(ErrorEvents(bot))
