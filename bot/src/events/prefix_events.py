"""Commands as a chat message (``!play``, ``@VectoBeat play``). The slash commands do the work.

What people write is never logged or stored. Everything that is not a command is dropped at once.
"""

from __future__ import annotations

import logging
from types import SimpleNamespace
from typing import Any, Dict, List, cast

import discord
import lavalink
from discord.ext import commands

from src.services import seats
from src.utils.cards import card, CardView, plain
from src.utils.embeds import EmbedFactory
from src.utils.i18n import language_for, mark, names_of, t
from src.utils.message_interaction import MessageInteraction, TidyInteraction
from src.utils.permissions import permission_label
from src.utils.prefix import (
    DEFAULT_PREFIX,
    PREFIX_COMMANDS,
    after_prefix,
    chat_names,
    choice_names,
    description,
    find_command,
    might_be_command,
    read_arguments,
    similar_command,
    slash_command,
    translated_name,
    typed_parameters,
)
from src.utils.replies import short_answer
from src.utils.time import ms_to_clock
from src.utils.tracks import visible_song
from src.utils.youtube import LINK_REFUSED, refused

MSG_NOTHING_PLAYING = mark("Nothing is playing right now.")
SEARCH_SECONDS = 60.0
LYRICS_LINES = 4  # before and after the current one

logger = logging.getLogger("VectoBeat.Prefix")


class PrefixEvents(commands.Cog):
    """Read chat messages and run the command in them."""

    def __init__(self, bot: commands.Bot) -> None:
        self.bot: Any = bot
        # Last known prefix per server. It only sorts out messages, the settings decide.
        self._prefixes: Dict[int, str] = {}

    @commands.Cog.listener()
    async def on_message(self, message: discord.Message) -> None:
        guild = message.guild
        if message.author.bot or message.webhook_id or not guild or not self.bot.intents.message_content:
            return
        bot_id = self.bot.user.id
        known = self._prefixes.get(guild.id, DEFAULT_PREFIX)
        if message.is_system() or not might_be_command(message.content, known, bot_id):
            return
        try:
            prefix = await self.bot.server_settings.command_prefix(guild.id)
        except Exception as exc:
            logger.warning("Could not read the prefix of guild %s: %r", guild.id, exc)
            prefix = known
        if prefix is None:
            return
        self._prefixes[guild.id] = prefix
        text = after_prefix(message.content, prefix, bot_id)
        if text:
            await self._handle(cast(Any, self._interaction(message)), text, prefix)

    def _interaction(self, message: discord.Message) -> MessageInteraction:
        """In the music channel all answers go away again."""
        assert message.guild is not None
        in_music_channel = str(message.channel.id) == self.bot.profile_manager.get(message.guild.id).music_channel_id
        return (TidyInteraction if in_music_channel else MessageInteraction)(self.bot, message)

    async def _handle(self, inter: discord.Interaction, text: str, prefix: str) -> None:
        lang = language_for(inter)
        name, rest = find_command(text, lang)
        seats.choose(self.bot, inter)
        # Other bots listen to "!" too, so an unknown word is most likely for them.
        meant = None if name or not self._has_session(inter) else similar_command(text.split()[0], lang)
        if not (name or meant):
            return
        try:
            if not await self._can_answer(inter):
                return
            if name:
                await self._run(inter, name, rest, prefix)
                return
            hint = t("Did you mean `{command}`?", lang, command=f"{prefix}{meant}")
            await inter.response.send_message(view=plain(hint), ephemeral=True)
        except Exception as exc:
            await self.bot.tree.on_error(inter, exc)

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

    # ------------------------------------------------------------------ commands without a slash command
    async def search(self, inter: discord.Interaction, query: str) -> None:
        """Show the results of a search. Picking one is the same as playing its link."""
        controls = self.bot.get_cog("MusicControls")
        lang = language_for(inter)
        factory = EmbedFactory(inter.guild.id, lang)  # type: ignore[union-attr]
        if not await controls._throttle_command(inter, "search"):
            return
        if not await controls._ensure_lavalink_available(inter, factory):
            return
        await inter.response.defer(ephemeral=True)
        if refused(query):
            await inter.followup.send(view=card(factory.warning(t(LINK_REFUSED, lang))), ephemeral=True)
            return
        results = await controls._resolve(query)
        found = [track for track in results.tracks or [] if track.uri]
        tracks, allowed = await controls._apply_source_policy(inter.guild, found)
        if not tracks:
            text = controls._source_policy_blocked(allowed, lang) if found else t("I found nothing for this search.", lang)
            await inter.followup.send(view=card(factory.warning(text)), ephemeral=True)
            return
        lines = [f"`{index}` {track.title} — {ms_to_clock(track.duration or 0)}" for index, track in enumerate(tracks, 1)]
        embed = factory.primary(t("Search results", lang), "\n".join(lines))
        await inter.followup.send(view=card(embed, SearchView(controls, tracks, lang)), ephemeral=True)

    async def lyrics(self, inter: discord.Interaction, *, private: bool = False) -> None:
        """Show the lines around the current one, and a link to all of them. The button answers privately."""
        lang = language_for(inter)
        factory = EmbedFactory(inter.guild.id, lang)  # type: ignore[union-attr]
        player = self.bot.lavalink.player_manager.get(inter.guild.id)  # type: ignore[union-attr]
        if not player or not player.is_playing or not visible_song(player):
            await short_answer(inter, MSG_NOTHING_PLAYING)
            return
        await inter.response.defer(ephemeral=private)
        track = player.current
        service = self.bot.lyrics_service
        found = player.fetch("lyrics_payload") or await service.fetch(
            title=track.title, artist=track.author, duration_ms=track.duration
        )
        text = service.snippet(found, position_ms=player.position, window=LYRICS_LINES, lang=lang) if found else None
        if not text:
            warning = factory.warning(t("I found no lyrics for this song.", lang))
            await inter.followup.send(view=card(warning), ephemeral=True)
            return
        await inter.followup.send(view=card(factory.primary(track.title, text)), ephemeral=private)


class SearchView(CardView):
    """The list of songs to pick from. Several can be added one after another."""

    def __init__(self, controls: Any, tracks: List[lavalink.AudioTrack], lang: str) -> None:
        super().__init__(timeout=SEARCH_SECONDS)
        options = [
            discord.SelectOption(label=track.title[:100] or "–", description=track.author[:100] or None, value=str(index))
            for index, track in enumerate(tracks[:25])
        ]
        select: discord.ui.Select[Any] = discord.ui.Select(placeholder=t("Choose a song", lang), options=options)

        async def play(interaction: discord.Interaction) -> None:
            await controls.play.callback(controls, interaction, tracks[int(select.values[0])].uri)

        select.callback = play  # type: ignore[method-assign]
        self.add_item(select)


async def setup(bot: commands.Bot) -> None:
    await bot.add_cog(PrefixEvents(bot))
