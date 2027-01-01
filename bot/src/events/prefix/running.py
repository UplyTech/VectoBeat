"""Runs a command that was typed."""

from __future__ import annotations

from types import SimpleNamespace
from typing import Any, List, cast

import discord

from src.utils.cards import card, plain
from src.utils.embeds import EmbedFactory
from src.utils.i18n import language_for, names_of, t
from src.utils.part import Part
from src.utils.permissions import permission_label
from src.utils.prefix_names import PREFIX_COMMANDS
from src.utils.prefix import chat_names, description, find_command, slash_command, translated_name
from src.utils.prefix_arguments import choice_names, read_arguments, typed_parameters


class PrefixRunning(Part):
    """Runs a command that was typed."""

    def _has_session(self, inter: discord.Interaction) -> bool:
        client = getattr(self.bot, "lavalink", None)
        player = client.player_manager.get(inter.guild.id) if client and inter.guild else None
        return bool(player and player.is_connected)

    async def _can_answer(self, inter: discord.Interaction) -> bool:
        """Slash commands may answer anywhere, a normal message needs the rights of the channel."""
        channel: Any = inter.channel
        try:
            rights = channel.permissions_for(inter.guild.me)  # type: ignore[union-attr]
        except discord.ClientException:  # the channel of a thread is not known
            return True
        in_thread = isinstance(channel, discord.Thread)
        if not (rights.send_messages_in_threads if in_thread else rights.send_messages):
            return False
        if not rights.embed_links:
            lang = language_for(inter)
            text = t("I need the permission `{permission}` in this channel. Slash commands work without it.", lang,
                     permission=permission_label("embed_links", lang))
            await inter.response.send_message(view=plain(text), ephemeral=True)
            return False
        return True

    async def _run(self, inter: discord.Interaction, name: str, rest: str, prefix: str) -> None:
        about = find_command(rest, language_for(inter))[0] if name == "help" else None
        if about or name == "playlist":
            await self._show_usage(inter, about or name, prefix)
            return
        own = {"search": self.search, "lyrics": self.lyrics}.get(name)
        # On its own it asks for the volume, as in most music bots.
        command = slash_command(self.bot.tree, "volume-info" if name == "volume" and not rest else name)
        arguments = read_arguments(self._parameters(name) if rest or name != "volume" else [], rest, language_for(inter))
        if arguments is None:
            await self._show_usage(inter, name, prefix)
            return
        if own:
            await own(inter, **arguments)
        elif command:
            await cast(Any, command.callback)(command.binding, inter, **arguments)
        self.bot.dispatch("app_command_completion", inter, command or SimpleNamespace(qualified_name=name))

    def _parameters(self, name: str) -> List[Any]:
        return typed_parameters(slash_command(self.bot.tree, "play" if name == "search" else name))

    async def _show_usage(self, inter: discord.Interaction, name: str, prefix: str) -> None:
        """Explain a command, or list all commands for playlists."""
        lang = language_for(inter)
        factory = EmbedFactory(inter.guild.id, lang)  # type: ignore[union-attr]
        if name == "playlist":
            embed = factory.primary(t("Playlists", lang))
            for command in (entry for entry in PREFIX_COMMANDS if entry.startswith("playlist ")):
                embed.add_field(
                    name=self._usage(command, prefix, lang), value=t(description(self.bot.tree, command), lang), inline=False
                )
        else:
            embed = factory.primary(self._usage(name, prefix, lang), t(description(self.bot.tree, name), lang))
            for parameter in self._parameters(name):
                about = " / ".join(choice_names(parameter, lang)) or t(str(parameter.description), lang)
                embed.add_field(name=f"<{names_of(lang).get(f'{parameter.name}:', parameter.name)}>", value=about, inline=False)
            others = ", ".join(f"`{prefix}{other}`" for other in chat_names(name, lang)[1:])
            if others:
                embed.add_field(name=t("Also", lang), value=others, inline=False)
        await inter.response.send_message(view=card(embed), ephemeral=True)

    def _usage(self, name: str, prefix: str, lang: str) -> str:
        names = names_of(lang)
        return " ".join((f"{prefix}{translated_name(name, lang)}", *(f"<{names.get(f'{parameter.name}:', parameter.name)}>" for parameter in self._parameters(name))))
