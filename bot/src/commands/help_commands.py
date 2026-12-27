from __future__ import annotations

import asyncio
import re
from collections import defaultdict
from typing import Any, Iterable, List, Optional, Sequence, Tuple

import discord
from discord import app_commands
from discord.ext import commands

from src.utils.i18n import ENGLISH, language_for, mark, t, tn
from src.utils.legal_links import WEBSITE_URL, add_legal_buttons, legal_footer
from src.utils.prefix import PREFIX_COMMANDS, description

# Discord wants an answer within three seconds.
PREFIX_LOOKUP_SECONDS = 1.0

# Heading for the commands of each file in src/commands.
CATEGORIES = {
    "music_controls": mark("Music"),
    "discover_commands": mark("Mood, radio and files"),
    "favorites_commands": mark("Favorites"),
    "quiz_commands": mark("Quiz and karaoke"),
    "queue_commands": mark("Queue and playlists"),
    "music_channel_commands": mark("Music channel"),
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


GUIDE_URL = f"{WEBSITE_URL}/guide"
# The most important things, one button each: emoji, name, commands.
QUICK = (
    ("🎵", mark("Play music"), ("/play", "/mood", "/radio", "/playfile", "/musicchannel create")),
    ("⏯️", mark("While it plays"), ("/nowplaying", "/skip", "/voteskip", "/pause", "/volume", "/loop")),
    ("📜", mark("Queue"), ("/queue", "/shuffle", "/move", "/remove", "/playlist save", "/playlist load")),
    ("❤️", mark("Favorites and fun"), ("/favorites list", "/favorites play", "/karaoke", "/quiz start")),
    ("⚙️", mark("Set up"), ("/settings language", "/dj add-role", "/musicchannel set", "/profile set-volume", "/privacy stats")),
)
# Words people use for what a command does, in English and German. A new language only needs its words here.
KEYWORDS = {
    "/play": "song music listen link spotify youtube musik hören abspielen lied spielen",
    "/volume": "louder quieter loud quiet sound lauter leiser laut leise ton lautstärke",
    "/loop": "repeat again wiederholen wiederholung dauerschleife schleife",
    "/skip": "next nächster nächstes weiter überspringen",
    "/voteskip": "vote abstimmen abstimmung",
    "/stop": "end finish beenden aufhören stoppen",
    "/pause": "break anhalten pausieren",
    "/resume": "continue fortsetzen weiterspielen",
    "/queue": "upcoming list warteschlange liste reihenfolge",
    "/shuffle": "random mix zufall mischen",
    "/nowplaying": "current title running aktuell läuft titel player",
    "/playlist save": "save keep speichern playlist",
    "/playlist load": "load open laden playlist",
    "/favorites list": "favorites favourites heart lieblingssongs favoriten herz merken",
    "/mood": "mood party focus chill gaming stimmung laune konzentration",
    "/radio": "radio station sender",
    "/playfile": "file upload mp3 datei hochladen eigene",
    "/musicchannel create": "channel requests musikkanal wünsche kanal",
    "/karaoke": "lyrics sing text songtext singen",
    "/quiz start": "quiz game guess spiel raten",
    "/connect": "join come beitreten holen",
    "/disconnect": "leave verlassen rauswerfen gehen",
    "/settings language": "language sprache deutsch english",
    "/dj add-role": "rights roles permission rechte rolle",
    "/privacy stats": "privacy data delete datenschutz daten löschen statistik",
}
FILLERS = frozenset("the this that and for with how what can want make machen will ich die der das den ein eine einen wie kann mit und mein meine meinen als bitte".split())
RESULTS = 5
Entry = Tuple[str, str, str]


def _words(text: str) -> List[str]:
    return [word for word in re.findall(r"\w+", text.lower()) if len(word) > 2 and word not in FILLERS]


def _alike(first: str, second: str) -> bool:
    """Return whether two words are the same, or one begins with the other as in "song" and "songs"."""
    short, long = sorted((first, second), key=len)
    return short == long or (len(short) >= 4 and long.startswith(short))


class HelpView(discord.ui.View):
    """Five buttons, the areas, a search and links."""

    def __init__(self, cog: HelpCommands, pages: Sequence[discord.Embed], lang: str) -> None:
        super().__init__(timeout=180)
        self.cog, self.pages, self.lang = cog, list(pages), lang
        for emoji, name, names in QUICK:
            self.add_item(QuickButton(emoji, name, names, lang))
        self.add_item(AreaSelect(self.pages, lang))
        self.add_item(SearchButton(lang))
        self.add_item(discord.ui.Button(label=t("Guide with pictures", lang), emoji="📖", url=GUIDE_URL, row=2))
        # Privacy policy, imprint and terms for users without a panel account (review M10).
        add_legal_buttons(self, lang)


class QuickButton(discord.ui.Button[HelpView]):
    def __init__(self, emoji: str, name: str, names: Sequence[str], lang: str) -> None:
        super().__init__(label=t(name, lang), emoji=emoji, style=discord.ButtonStyle.primary, row=0)
        self.names = names

    async def callback(self, interaction: discord.Interaction) -> None:
        assert self.view is not None
        known = {name: (area, name, text) for area, name, text in self.view.cog._entries(self.view.lang)}
        embed = self.view.cog.results_page(str(self.label), [known[name] for name in self.names if name in known], self.view.lang)
        await interaction.response.edit_message(embed=embed, view=self.view)


class AreaSelect(discord.ui.Select[HelpView]):
    def __init__(self, pages: Sequence[discord.Embed], lang: str) -> None:
        options = [discord.SelectOption(label=str(page.title)[:100], value=str(place)) for place, page in enumerate(pages)][:25]
        super().__init__(placeholder=t("Choose a topic", lang), options=options, row=1)

    async def callback(self, interaction: discord.Interaction) -> None:
        assert self.view is not None
        await interaction.response.edit_message(embed=self.view.pages[int(self.values[0])], view=self.view)


class SearchButton(discord.ui.Button[HelpView]):
    def __init__(self, lang: str) -> None:
        super().__init__(label=t("Search", lang), emoji="🔎", style=discord.ButtonStyle.secondary, custom_id="vb:help:search", row=2)

    async def callback(self, interaction: discord.Interaction) -> None:
        assert self.view is not None
        await interaction.response.send_modal(SearchModal(self.view))


class SearchModal(discord.ui.Modal):
    def __init__(self, view: HelpView) -> None:
        super().__init__(title=t("What do you want to do?", view.lang))
        self.page = view
        self.wish: discord.ui.TextInput[Any] = discord.ui.TextInput(
            label=t("In your own words", view.lang), placeholder=t("For example: make it louder", view.lang), max_length=100)
        self.add_item(self.wish)

    async def on_submit(self, interaction: discord.Interaction) -> None:  # type: ignore[override]
        cog, lang = self.page.cog, self.page.lang
        wish = str(self.wish.value)
        embed = cog.results_page(discord.utils.escape_markdown(wish), cog.search(wish, lang), lang)
        await interaction.response.edit_message(embed=embed, view=self.page)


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

    def _entries(self, lang: str) -> List[Entry]:
        """Return area, name and description of every command."""
        entries: List[Entry] = []
        for command in self.bot.tree.get_commands():
            if isinstance(command, (app_commands.Command, app_commands.Group)):
                entries.extend(self._flatten_command(command, lang))
        return entries

    def search(self, wish: str, lang: Optional[str]) -> List[Entry]:
        """Return the commands that fit a wish in plain words, the best one first."""
        words = _words(wish)
        found = []
        for area, name, text in self._entries(lang or ENGLISH):
            parts = ((5, _words(KEYWORDS.get(name, ""))), (4, _words(name)), (1, _words(text)))
            points = sum(max((weight for weight, terms in parts if any(_alike(word, term) for term in terms)), default=0) for word in words)
            if points:
                found.append((points, (area, name, text)))
        return [entry for _points, entry in sorted(found, key=lambda pair: -pair[0])[:RESULTS]]

    @staticmethod
    def results_page(title: str, entries: Sequence[Entry], lang: str) -> discord.Embed:
        """Show a few commands."""
        embed = discord.Embed(title=title[:256], color=discord.Color.blurple())
        if not entries:
            embed.description = t("I found nothing for that. Try another word, or choose a topic below.", lang)
        for _area, name, text in entries:
            embed.add_field(name=name, value=text, inline=False)
        embed.set_footer(text=legal_footer(lang))
        return embed

    def _start_page(self, lang: str, prefix: Optional[str]) -> discord.Embed:
        text = t("Join a voice channel and type `/play` with the name of a song. The buttons show you the rest.", lang)
        if prefix:
            text += " " + t("Music also works as a chat message, for example `{prefix}play`.", lang, prefix=prefix)
        embed = discord.Embed(title=t("What do you want to do?", lang), description=text, color=discord.Color.blurple())
        embed.set_footer(text=legal_footer(lang))
        return embed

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
        entries = self._entries(lang)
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
        targets = self._entries(lang)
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

    @app_commands.command(name="help", description="Find the right command for what you want to do.")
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

        prefix = await self._chat_prefix(interaction.guild)
        pages = self._build_pages(lang, prefix)
        await interaction.response.send_message(embed=self._start_page(lang, prefix), view=HelpView(self, pages, lang), ephemeral=True)

    @help.autocomplete("command")
    async def help_autocomplete(self, interaction: discord.Interaction, current: str) -> List[app_commands.Choice[str]]:
        lang = language_for(interaction)
        values = [name for _, name, _ in self._entries(lang)]
        current_lower = current.lower()
        filtered = [v for v in values if current_lower in v.lower()][:25]
        return [app_commands.Choice(name=v, value=v) for v in filtered]


async def setup(bot: commands.Bot) -> None:
    await bot.add_cog(HelpCommands(bot))
