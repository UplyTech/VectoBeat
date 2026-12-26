from __future__ import annotations

import asyncio
from collections import defaultdict
from typing import Iterable, List, Optional, Sequence, Tuple

import discord
from discord import app_commands
from discord.ext import commands

from src.utils.i18n import language_for, mark, t, tn
from src.utils.legal_links import add_legal_buttons, legal_footer
from src.utils.prefix import PREFIX_COMMANDS, description

# Discord wants an answer within three seconds.
PREFIX_LOOKUP_SECONDS = 1.0

# Heading for the commands of each file in src/commands.
CATEGORIES = {
    "music_controls": mark("Music"),
    "queue_commands": mark("Queue and playlists"),
    "connection_commands": mark("Voice channel"),
    "dj_commands": mark("DJ roles"),
    "profile_commands": mark("Music on this server"),
    "settings_commands": mark("Settings"),
    "membership_commands": mark("Plan"),
    "info_commands": mark("About the bot"),
    "moderator_toolkit": mark("Moderation"),
    "privacy_commands": mark("Privacy"),
    "compliance_commands": mark("Activity log"),
    "concierge_commands": mark("Concierge"),
    "success_pod_commands": mark("Requests"),
    "scaling_commands": mark("Automatic scaling"),
    "chaos_commands": mark("Failure drills"),
}


def _module_to_category(module: Optional[str], lang: str) -> str:
    return t(CATEGORIES.get((module or "").rpartition(".")[2], mark("Other")), lang)


class HelpPaginationView(discord.ui.View):
    def __init__(self, pages: Sequence[discord.Embed], categories: Sequence[str], lang: str) -> None:
        super().__init__(timeout=180)
        self.previous_button.label = t("Back", lang)
        self.next_button.label = t("Next", lang)
        self.pages = list(pages)
        self.index = 0
        disabled = len(self.pages) <= 1
        self.previous_button.disabled = disabled
        self.next_button.disabled = disabled

        # Category selector to jump directly to a section.
        if categories:
            options = [discord.SelectOption(label=cat, value=str(i)) for i, cat in enumerate(categories)]
            select = discord.ui.Select(
                placeholder=t("Choose a topic", lang), options=options, min_values=1, max_values=1
            )

            async def _on_select(interaction: discord.Interaction) -> None:
                try:
                    target = int(select.values[0])
                    self.index = max(0, min(target, len(self.pages) - 1))
                except Exception:
                    self.index = 0
                await self._update(interaction)

            select.callback = _on_select  # type: ignore[assignment]
            self.add_item(select)

        # Privacy policy, imprint and terms for users without a panel account (review M10).
        add_legal_buttons(self, lang)

    async def _update(self, interaction: discord.Interaction) -> None:
        embed = self.pages[self.index]
        await interaction.response.edit_message(embed=embed, view=self)

    @discord.ui.button(style=discord.ButtonStyle.secondary)
    async def previous_button(self, interaction: discord.Interaction, _: discord.ui.Button) -> None:
        if not self.pages:
            return
        self.index = (self.index - 1) % len(self.pages)
        await self._update(interaction)

    @discord.ui.button(style=discord.ButtonStyle.secondary)
    async def next_button(self, interaction: discord.Interaction, _: discord.ui.Button) -> None:
        if not self.pages:
            return
        self.index = (self.index + 1) % len(self.pages)
        await self._update(interaction)

    async def on_timeout(self) -> None:
        for item in self.children:
            if isinstance(item, discord.ui.Button) and not item.url:
                item.disabled = True


class HelpCommands(commands.Cog):
    """Dynamic help command that introspects registered slash commands."""

    def __init__(self, bot: commands.Bot) -> None:
        from typing import cast, Any
        from src.main import VectoBeat
        self.bot: VectoBeat = cast(Any, bot)

    def _flatten_command(
        self,
        command: app_commands.Command | app_commands.Group,
        lang: str,
        parents: Optional[List[str]] = None,
    ) -> Iterable[Tuple[str, str, str]]:
        parents = parents or []
        if isinstance(command, app_commands.Group):
            for child in command.commands:
                yield from self._flatten_command(child, lang, parents + [command.name])
            return

        full_name = "/" + " ".join(parents + [command.name])
        description = t(command.description, lang)

        callback = getattr(command, "callback", None)
        module = getattr(callback, "__module__", None)
        category = _module_to_category(module, lang)
        yield (category, full_name, description)

    async def _chat_prefix(self, guild: Optional[discord.Guild]) -> Optional[str]:
        """Return the prefix for commands as a chat message, or None if they do not work here."""
        if not guild or not self.bot.intents.message_content:
            return None
        try:
            return await asyncio.wait_for(self.bot.server_settings.command_prefix(guild.id), PREFIX_LOOKUP_SECONDS)
        except Exception:
            return None

    def _prefix_page(self, prefix: str, lang: str) -> discord.Embed:
        """List the commands that also work as a chat message, with their short forms."""
        embed = discord.Embed(
            title=t("As a chat message", lang),
            description=t("Write them like any other message. You can also mention me instead of `{prefix}`.", lang, prefix=prefix),
            color=discord.Color.blurple(),
        )
        for name, others in PREFIX_COMMANDS.items():
            names = ", ".join(f"{prefix}{entry}" for entry in (name, *others))
            embed.add_field(name=names, value=t(description(self.bot.tree, name), lang), inline=False)
        embed.set_footer(text=tn("{count} command", "{count} commands", len(PREFIX_COMMANDS), lang))
        return embed

    def _build_pages(self, lang: str, prefix: Optional[str] = None) -> List[discord.Embed]:
        entries: List[Tuple[str, str, str]] = []
        for command in self.bot.tree.get_commands():
            if isinstance(command, (app_commands.Command, app_commands.Group)):
                entries.extend(self._flatten_command(command, lang))

        grouped = defaultdict(list)
        for category, name, description in sorted(entries, key=lambda item: (item[0], item[1])):
            grouped[category].append((name, description))

        pages: List[discord.Embed] = []
        if not grouped:
            embed = discord.Embed(
                title=t("Help", lang),
                description=t("There are no commands right now.", lang),
                color=discord.Color.blurple(),
            )
            pages.append(embed)
            return pages

        intro = t("Type a command in any text channel.", lang)
        if prefix:
            intro += " " + t("Music also works as a chat message, for example `{prefix}play`.", lang, prefix=prefix)
        for category, commands_list in grouped.items():
            embed = discord.Embed(
                title=category,
                description=intro,
                color=discord.Color.blurple(),
            )
            for name, description in commands_list:
                embed.add_field(name=name, value=description, inline=False)
            count = tn("{count} command", "{count} commands", len(commands_list), lang)
            embed.set_footer(text=f"{count} · {legal_footer(lang)}")
            pages.append(embed)
        if prefix:
            pages.append(self._prefix_page(prefix, lang))
        return pages

    def _find_command_match(self, name: str, lang: str) -> Optional[Tuple[str, str, str]]:
        targets: List[Tuple[str, str, str]] = []
        for command in self.bot.tree.get_commands():
            if isinstance(command, (app_commands.Command, app_commands.Group)):
                targets.extend(self._flatten_command(command, lang))
        lookup = {full.lower(): (category, desc) for category, full, desc in targets}
        for key, (category, desc) in lookup.items():
            if key == name.lower() or key.endswith(f" {name.lower()}") or key.lstrip("/").lower() == name.lower():
                return key, category, desc
        return None

    def _format_command_parameters(self, cmd_obj: app_commands.Command, lang: str) -> List[str]:
        parameters: List[str] = []
        for param in cmd_obj.parameters:
            param_name = f"<{param.name}>"
            param_desc = t(str(param.description), lang)
            optional = "" if param.required else f" ({t('optional', lang)})"
            parameters.append(f"`{param_name}`{optional} – {param_desc}")
        return parameters

    def _command_details_embed(self, name: str, lang: str) -> Optional[discord.Embed]:
        """Return a detailed embed for a specific command name."""
        match = self._find_command_match(name, lang)
        if not match:
            return None

        cmd_obj = next((c for c in self.bot.tree.get_commands() if isinstance(c, (app_commands.Command, app_commands.Group)) and match[0].lstrip("/") == c.qualified_name), None)
        
        parameters = []
        if isinstance(cmd_obj, app_commands.Command):
            parameters = self._format_command_parameters(cmd_obj, lang)

        embed = discord.Embed(
            title=match[0],
            description=match[2],
            color=discord.Color.blurple(),
        )
        embed.add_field(name=t("Topic", lang), value=match[1], inline=True)
        if parameters:
            embed.add_field(name=t("You can add", lang), value="\n".join(parameters), inline=False)
        else:
            embed.add_field(name=t("You can add", lang), value=t("Nothing, just send the command.", lang), inline=False)
        return embed

    @app_commands.command(name="help", description="Show all commands.")
    @app_commands.describe(command="Show more about this command")
    async def help(self, interaction: discord.Interaction, command: Optional[str] = None) -> None:
        lang = language_for(interaction)
        if command:
            detail = self._command_details_embed(command, lang)
            if not detail:
                await interaction.response.send_message(
                    t("There is no command called `{command}`.", lang, command=command), ephemeral=True
                )
                return
            await interaction.response.send_message(embed=detail, ephemeral=True)
            return

        pages = self._build_pages(lang, await self._chat_prefix(interaction.guild))
        categories = [str(page.title) for page in pages]
        view = HelpPaginationView(pages, categories, lang)
        await interaction.response.send_message(embed=pages[0], view=view, ephemeral=True)

    @help.autocomplete("command")
    async def help_autocomplete(self, interaction: discord.Interaction, current: str) -> List[app_commands.Choice[str]]:
        lang = language_for(interaction)
        entries: List[Tuple[str, str, str]] = []
        for command in self.bot.tree.get_commands():
            if isinstance(command, (app_commands.Command, app_commands.Group)):
                entries.extend(self._flatten_command(command, lang))
        values = [name for _, name, _ in entries]
        current_lower = current.lower()
        filtered = [v for v in values if current_lower in v.lower()][:25]
        return [app_commands.Choice(name=v, value=v) for v in filtered]


async def setup(bot: commands.Bot) -> None:
    await bot.add_cog(HelpCommands(bot))
