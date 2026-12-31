"""Moderator toolkit commands for quick-response macros and badges."""

from __future__ import annotations

from typing import TypedDict, List
import discord
from discord import app_commands
from discord.ext import commands
from typing import TYPE_CHECKING, cast
if TYPE_CHECKING:
    from src.main import VectoBeat

from src.utils.cards import plain
from src.utils.i18n import language_for, mark, t

MSG_MODERATORS_ONLY = mark("Only moderators can do this.")


class Macro(TypedDict):
    id: str
    label: str
    body: str

MODERATOR_MACROS: List[Macro] = [
    {
        "id": "ack_incident",
        "label": mark("Problem reported"),
        "body": mark(
            "Thanks for the report, we are looking into it. "
            "Please tell us the server ID and the last command that didn't work."
        ),
    },
    {
        "id": "queue_cleanup",
        "label": mark("Loud songs or duplicates"),
        "body": mark(
            "The bot removes duplicates and evens out the volume by itself. "
            "Is a song still too loud? Then send us 2 or 3 links, so that we can check it."
        ),
    },
    {
        "id": "status_check",
        "label": mark("Ask for the connection details"),
        "body": mark(
            "We don't see a fault on our side. Please use /voiceinfo and /lavalink and send us what they show. "
            "We stay with you until it works."
        ),
    },
]

BADGES = [
    (mark("First aider"), mark("Followed up on at least 3 outages")),
    (mark("Guide writer"), mark("Published a guide in the forum")),
    (mark("Lead moderator"), mark("Active moderator on a server with Pro or higher")),
]


class ModeratorToolkit(commands.Cog):
    """Macros and badges to speed up moderator responses."""

    help_area = mark("Moderation")
    help_place = 140

    def __init__(self, bot: commands.Bot) -> None:
        self.bot = cast("VectoBeat", bot)

    @staticmethod
    def _is_moderator(member: discord.Member | None) -> bool:
        if not member:
            return False
        perms = member.guild_permissions
        return perms.manage_messages or perms.manage_guild or perms.administrator

    @app_commands.command(name="macro", description="Use a prepared answer. Only you see it at first.")
    @app_commands.describe(macro="The prepared answer", post_public="Post it in the channel right away")
    async def macro(self, inter: discord.Interaction, macro: str, post_public: bool = False) -> None:
        lang = language_for(inter)
        if not isinstance(inter.user, discord.Member) or not self._is_moderator(inter.user):
            await inter.response.send_message(view=plain(t(MSG_MODERATORS_ONLY, lang)), ephemeral=True)
            return

        macro_def = next((item for item in MODERATOR_MACROS if item["id"] == macro), None)
        if not macro_def:
            await inter.response.send_message(view=plain(t("This answer does not exist.", lang)), ephemeral=True)
            return

        content = t(macro_def["body"], language_for(inter, public=True))
        if post_public:
            await inter.response.send_message(view=plain(content), ephemeral=False)
        else:
            await inter.response.send_message(view=plain(f"{t('Your answer to copy:', lang)}\n{content}"), ephemeral=True)

    @macro.autocomplete("macro")
    async def macro_autocomplete(self, inter: discord.Interaction, current: str) -> List[app_commands.Choice[str]]:
        lang = language_for(inter)
        current_lower = current.lower()
        labels = {macro["id"]: t(macro["label"], lang) for macro in MODERATOR_MACROS}
        matches = [
            app_commands.Choice(name=label, value=macro_id)
            for macro_id, label in labels.items()
            if current_lower in label.lower() or current_lower in macro_id
        ]
        return matches[:10]

    @app_commands.command(name="badges", description="Show the badges for moderators.")
    async def badges(self, inter: discord.Interaction) -> None:
        lang = language_for(inter)
        if not isinstance(inter.user, discord.Member) or not self._is_moderator(inter.user):
            await inter.response.send_message(view=plain(t(MSG_MODERATORS_ONLY, lang)), ephemeral=True)
            return

        lines = [f"• **{t(name, lang)}** — {t(desc, lang)}" for name, desc in BADGES]
        await inter.response.send_message(
            view=plain(f"{t('Badges for moderators:', lang)}\n" + "\n".join(lines)),
            ephemeral=True,
        )


async def setup(bot: commands.Bot) -> None:
    await bot.add_cog(ModeratorToolkit(bot))
