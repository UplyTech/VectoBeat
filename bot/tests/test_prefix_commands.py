"""Commands as a chat message: they run the slash commands, and everything else in the channel is left alone."""

import asyncio
import logging
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import discord
import pytest
import pytest_asyncio
from discord.ext import commands

import src.main as main
from src.configs.schema import ControlPanelAPIConfig
from src.services.dj_permission_service import DJPermissionManager
from src.services.profile_service import GuildProfileManager
from src.services.server_settings_service import GuildSettingsState, ServerSettingsService
from src.utils import message_interaction
from src.utils.prefix import PREFIX_COMMANDS, after_prefix, find_command, similar_command

BOT_ID = 99
DJ_ROLE = 500
EXTENSIONS = ("commands.music_controls", "commands.queue_commands", "commands.connection_commands",
              "commands.help_commands", "events.error_events", "events.prefix_events")


class Player:
    guild_id = 1
    channel_id = 10
    is_playing = is_connected = True
    paused = False
    volume = 100
    loop = 0
    position = 0

    def __init__(self):
        self.current = track("Song")
        self.queue = [track("Next"), track("Later")]
        self.data = {}
        self.skip, self.stop, self.seek, self.play = AsyncMock(), AsyncMock(), AsyncMock(), AsyncMock()

    def store(self, key, value):
        self.data[key] = value

    def fetch(self, key, default=None):
        return self.data.get(key, default)

    def add(self, entry):
        self.queue.append(entry)

    async def set_volume(self, level):
        self.volume = level

    async def set_pause(self, paused):
        self.paused = paused


def track(title):
    return SimpleNamespace(title=title, author="Artist", duration=200_000, uri=f"https://music.test/{title}",
                           identifier=title, source_name="youtube")


class Chat:
    """A server with one text channel and the real commands."""

    def __init__(self, bot, tmp_path):
        self.bot = bot
        self.player = Player()
        bot.logger = logging.getLogger("test")
        bot.lavalink = SimpleNamespace(
            player_manager=SimpleNamespace(get=lambda _guild: self.player, players={}),
            node_manager=SimpleNamespace(available_nodes=[object()]),
            get_tracks=AsyncMock(return_value=SimpleNamespace(load_type="search", tracks=[track("One"), track("Two")])),
        )
        bot.dj_permissions = DJPermissionManager(tmp_path / "dj.json")
        bot.profile_manager = GuildProfileManager(path=tmp_path / "profiles.json")
        settings = ServerSettingsService(ControlPanelAPIConfig(enabled=True, base_url="https://vectobeat.test", api_key="k"))
        self.state = GuildSettingsState("free", {}, None)
        settings.get_settings = AsyncMock(side_effect=lambda _guild: self.state)
        bot.server_settings = settings
        self.configure()
        self.sent = []
        self.rights = discord.Permissions.all()
        self.channel = MagicMock(spec=discord.TextChannel, id=20)
        self.channel.permissions_for = lambda _member: self.rights
        self.channel.typing = AsyncMock()
        self.channel.send = AsyncMock(side_effect=self._send)
        self.guild = SimpleNamespace(
            id=1, shard_id=0, preferred_locale="en-US", me=object(), voice_client=object(),
            get_member=lambda _user: None, get_role=lambda role: SimpleNamespace(mention=f"<@&{role}>"),
        )

    def configure(self, tier="free", **settings):
        self.state = self.bot.server_settings._state_from_payload({"tier": tier, "settings": settings})

    async def _send(self, content=None, **parts):
        answer = SimpleNamespace(id=100 + len(self.sent), content=content, parts=parts, edit=AsyncMock(), delete=AsyncMock())
        self.sent.append(answer)
        return answer

    async def write(self, content, *, roles=(), admin=False, bot=False, webhook_id=None):
        author = MagicMock(spec=discord.Member, id=7, bot=bot, display_name="Tim")
        author.guild_permissions = discord.Permissions(administrator=admin, manage_guild=admin)
        author.roles = [SimpleNamespace(id=role) for role in roles]
        author.voice = SimpleNamespace(channel=SimpleNamespace(id=10))
        message = MagicMock(spec=discord.Message, id=50, content=content, author=author, guild=self.guild,
                            channel=self.channel, webhook_id=webhook_id, created_at=discord.utils.utcnow())
        message.is_system.return_value = False
        before = len(self.sent)
        await self.bot.get_cog("PrefixEvents").on_message(message)
        return self.sent[before:]

    @staticmethod
    def text(answers):
        """Return everything the user can read in the last answer."""
        embed = answers[-1].parts.get("embed")
        fields = [f"{field.name} {field.value}" for field in embed.fields] if embed else []
        return "\n".join(filter(None, (answers[-1].content, embed and embed.title, embed and embed.description, *fields)))


@pytest_asyncio.fixture
async def chat(tmp_path):
    intents = discord.Intents(guilds=True, guild_messages=True, message_content=True)
    bot = commands.Bot(command_prefix=commands.when_mentioned, intents=intents, help_command=None)
    bot._connection.user = SimpleNamespace(id=BOT_ID)
    server = Chat(bot, tmp_path)
    for extension in EXTENSIONS:
        await bot.load_extension(f"src.{extension}")
    yield server
    await bot.close()


# ------------------------------------------------------------------ reading a message
def test_every_name_belongs_to_one_command():
    names = [name for command, others in PREFIX_COMMANDS.items() for name in (command, *others)]
    assert len(names) == len(set(names))


@pytest.mark.parametrize("content, prefix, expected", [
    ("!play Queen", "!", "play Queen"),
    ("play Queen", "!", None),
    ("! play is over", "!", None),  # ordinary text
    ("vb play Queen", "vb", "play Queen"),
    ("Vb play", "vb", "play"),
    (f"<@{BOT_ID}> play", "!", "play"),
    (f"<@!{BOT_ID}>play", "!", "play"),
    (f"hello <@{BOT_ID}> play", "!", None),
])
def test_prefix_and_mention(content, prefix, expected):
    assert after_prefix(content, prefix, BOT_ID) == expected


@pytest.mark.parametrize("text, expected", [
    ("p Queen live", ("play", "Queen live")), ("NEXT", ("skip", "")), ("vs", ("voteskip", "")), ("v 50", ("volume", "50")),
    ("timeshift 1:30", ("seek", "1:30")), ("playlist Save my  mix", ("playlist save", "my  mix")),
    ("playlist", ("playlist", "")), ("playlist rename x", ("playlist", "rename x")), ("ban Tim", (None, "Tim")), ("", (None, "")),
])
def test_find_command(text, expected):
    assert find_command(text) == expected


@pytest.mark.parametrize("word, expected", [
    ("plya", "play"), ("skpi", "skip"), ("pley", "play"), ("quue", "queue"), ("volumee", "volume"),
    ("ban", None), ("x", None), ("o", None), ("player", None), ("hello", None),
])
def test_only_one_typo_counts(word, expected):
    assert similar_command(word) == expected


# ------------------------------------------------------------------ who gets an answer
@pytest.mark.asyncio
@pytest.mark.parametrize("content", ["hello", "", "what a play", "! stop that", "!ban Tim", "!", f"<@{BOT_ID}>", "?skip"])
async def test_other_messages_are_ignored(chat, content):
    assert await chat.write(content) == []
    chat.player.skip.assert_not_awaited()


@pytest.mark.asyncio
async def test_ordinary_chat_does_not_even_read_the_settings(chat):
    for content in ("hello", "playing now", "we all play guitar", "https://music.test/play"):
        await chat.write(content)
    chat.bot.server_settings.get_settings.assert_not_awaited()


@pytest.mark.asyncio
async def test_bots_webhooks_and_direct_messages_are_ignored(chat):
    await chat.write("!skip", bot=True)
    await chat.write("!skip", webhook_id=3)
    chat.guild = None
    await chat.write("!skip")
    chat.player.skip.assert_not_awaited()


@pytest.mark.asyncio
async def test_without_the_intent_nothing_is_read(chat):
    chat.bot._connection._intents.message_content = False
    assert await chat.write("!skip") == await chat.write(f"<@{BOT_ID}> skip") == []


@pytest.mark.asyncio
async def test_a_server_can_switch_it_off(chat):
    chat.configure(prefixEnabled=False)
    assert await chat.write("!skip") == await chat.write(f"<@{BOT_ID}> skip") == []
    chat.player.skip.assert_not_awaited()


@pytest.mark.asyncio
async def test_typos_get_a_hint_only_while_music_is_on(chat):
    assert "`!skip`" in chat.text(await chat.write("!skpi"))
    chat.player.skip.assert_not_awaited()
    chat.player = None
    assert await chat.write("!skpi") == []


# ------------------------------------------------------------------ own prefix
@pytest.mark.asyncio
async def test_own_prefix_comes_with_a_plan(chat):
    chat.configure("starter", customPrefix="vb")
    await chat.write("!skip")
    chat.player.skip.assert_not_awaited()
    await chat.write("vb skip")
    chat.player.skip.assert_awaited_once()
    chat.configure("free", customPrefix="vb")  # the plan has ended
    await chat.write("vb skip")
    chat.player.skip.assert_awaited_once()
    await chat.write("!skip")
    assert chat.player.skip.await_count == 2


@pytest.mark.asyncio
@pytest.mark.parametrize("tier, stored, enabled, expected", [
    ("free", "?", True, "!"), ("starter", "?", True, "?"), ("pro", " ", True, "!"), ("pro", None, True, "!"),
    ("starter", "?", None, "?"), ("starter", "?", False, None),
])
async def test_prefix_of_a_server(tier, stored, enabled, expected):
    service = ServerSettingsService(ControlPanelAPIConfig(enabled=True, base_url="https://vectobeat.test", api_key="k"))
    state = service._state_from_payload({"tier": tier, "settings": {"customPrefix": stored, "prefixEnabled": enabled}})
    service.get_settings = AsyncMock(return_value=state)
    assert await service.command_prefix(1) == expected


@pytest.mark.asyncio
async def test_unreachable_settings_keep_the_last_prefix(chat):
    chat.configure("starter", customPrefix="?")
    await chat.write("?skip")
    chat.bot.server_settings.get_settings = AsyncMock(side_effect=TimeoutError)
    await chat.write("?skip")
    assert chat.player.skip.await_count == 2


# ------------------------------------------------------------------ the commands
@pytest.mark.asyncio
async def test_every_command_leads_to_a_slash_command_or_its_own(chat):
    from src.utils.prefix import OWN_COMMANDS, slash_command
    for name in PREFIX_COMMANDS:
        assert (slash_command(chat.bot.tree, name) is None) == (name in OWN_COMMANDS), name


@pytest.mark.asyncio
async def test_play_searches_for_everything_behind_the_command(chat):
    answers = await chat.write("!p Queen  live")
    chat.bot.lavalink.get_tracks.assert_awaited_once_with("ytsearch:Queen  live")
    assert "One" in chat.text(answers)
    assert chat.player.queue[-1].title == "One" and chat.player.queue[-1].requester == 7


@pytest.mark.asyncio
async def test_link_without_preview(chat):
    await chat.write("!play <https://music.test/One>")
    chat.bot.lavalink.get_tracks.assert_awaited_once_with("https://music.test/One")


@pytest.mark.asyncio
async def test_plan_limits_apply(chat):
    chat.configure(queueLimit=2)
    assert "The queue is full" in chat.text(await chat.write("!play Queen"))
    assert len(chat.player.queue) == 2


@pytest.mark.asyncio
@pytest.mark.parametrize("content, check", [
    ("!volume 40", lambda player: player.volume == 40),
    ("!vol 40%", lambda player: player.volume == 40),
    ("!pause", lambda player: player.paused),
    ("!stop", lambda player: player.stop.await_count == 1 and not player.queue),
    ("!seek 1:30", lambda player: player.seek.await_args.args == (90_000,)),
    ("!replay", lambda player: player.seek.await_args.args == (0,)),
    ("!remove 1", lambda player: [entry.title for entry in player.queue] == ["Later"]),
    ("!move 2 1", lambda player: [entry.title for entry in player.queue] == ["Later", "Next"]),
    ("!clear", lambda player: not player.queue),
    ("!loop queue", lambda player: player.loop == 2),
    ("!loop track", lambda player: player.loop == 1),
    (f"<@{BOT_ID}> volume 40", lambda player: player.volume == 40),
])
async def test_commands_reach_the_player(chat, content, check):
    answers = await chat.write(content)
    assert check(chat.player) and len(answers) == 1


@pytest.mark.asyncio
@pytest.mark.parametrize("content", ["!volume 300", "!volume loud", "!remove", "!move 1", "!loop sometimes", "!play", "!seek"])
async def test_wrong_input_shows_how_it_works(chat, content):
    answers = await chat.write(content)
    assert f"{content.split()[0]} <" in chat.text(answers)
    assert chat.player.volume == 100 and len(chat.player.queue) == 2 and chat.player.loop == 0


@pytest.mark.asyncio
async def test_volume_alone_shows_the_volume(chat):
    assert "`100%`" in chat.text(await chat.write("!volume"))


@pytest.mark.asyncio
async def test_dj_roles_apply(chat):
    await chat.bot.dj_permissions.add_role(1, DJ_ROLE)
    assert "You need a DJ role" in chat.text(await chat.write("!skip"))
    chat.player.skip.assert_not_awaited()
    await chat.write("!skip", roles=[DJ_ROLE])
    chat.player.skip.assert_awaited_once()


@pytest.mark.asyncio
async def test_playlists(chat):
    service = chat.bot.playlist_service = MagicMock()
    service.list_playlists = AsyncMock(return_value=["mix"])
    service.save_playlist = AsyncMock(return_value=3)
    assert "Manage Server" in chat.text(await chat.write("!playlist save my mix"))
    assert "Starter plan" in chat.text(await chat.write("!playlist save my mix", admin=True))
    chat.configure("starter")
    await chat.write("!playlist save my mix", admin=True)
    assert service.save_playlist.await_args.args[1] == "my mix"
    assert "mix" in chat.text(await chat.write("!playlist list"))
    assert "!playlist load" in chat.text(await chat.write("!playlist"))


@pytest.mark.asyncio
async def test_names_of_playlists_stay_out_of_the_log(chat, caplog):
    chat.configure("starter")
    chat.bot.playlist_service = MagicMock(
        list_playlists=AsyncMock(return_value=[]), save_playlist=AsyncMock(return_value=3),
        load_playlist=AsyncMock(return_value=([], {})),
    )
    with caplog.at_level(logging.DEBUG):
        await chat.write("!playlist save secret", admin=True)
        await chat.write("!playlist load secret", admin=True)
        await chat.write("!play secret")
        await chat.write("!skpi secret")
    assert "secret" not in caplog.text


@pytest.mark.asyncio
async def test_search_offers_songs_to_pick(chat):
    answers = await chat.write("!search Queen")
    view = answers[-1].parts["view"]
    assert [option.label for option in view.children[0].options] == ["One", "Two"]

    controls = chat.bot.get_cog("MusicControls")
    controls._player = AsyncMock(return_value=None)
    view.children[0]._values = ["1"]
    press = SimpleNamespace(
        client=chat.bot, guild=chat.guild, user=MagicMock(spec=discord.Member, id=8), locale="en-US", guild_locale="en-US",
        response=SimpleNamespace(defer=AsyncMock()),
    )
    resolve = controls._resolve = AsyncMock()
    controls._player.return_value = chat.player
    resolve.return_value = SimpleNamespace(load_type="track", tracks=[track("Two")])
    press.followup = SimpleNamespace(send=AsyncMock())
    await view.children[0].callback(press)
    resolve.assert_awaited_once_with("https://music.test/Two")
    assert chat.player.queue[-1].title == "Two"


@pytest.mark.asyncio
async def test_lyrics(chat):
    chat.bot.lyrics_service = MagicMock(fetch=AsyncMock(return_value=None), snippet=MagicMock(return_value="▶ La"))
    assert "no lyrics" in chat.text(await chat.write("!lyrics"))
    chat.player.store("lyrics_payload", {"lines": []})
    assert "▶ La" in chat.text(await chat.write("!lyrics"))
    chat.player.is_playing = False
    assert "Nothing is playing" in chat.text(await chat.write("!lyrics"))


# ------------------------------------------------------------------ help
@pytest.mark.asyncio
async def test_help(chat):
    chat.configure("starter", customPrefix="?")
    answers = await chat.write("?help")
    assert "`?play`" in chat.text(answers)
    pages = answers[-1].parts["view"].pages
    page = "\n".join(f"{field.name} {field.value}" for field in pages[-1].fields)
    assert "?search" in page and "?volume, ?vol, ?v" in page and "Set the volume" in page
    assert "?seek <position>" in chat.text(await chat.write("?help seek"))
    assert "no command called" in chat.text(await chat.write("?help nonsense"))


@pytest.mark.asyncio
async def test_slash_help_leaves_the_prefix_out_when_it_is_off(chat):
    chat.configure(prefixEnabled=False)
    inter = SimpleNamespace(client=chat.bot, guild=chat.guild, locale="en-US", guild_locale="en-US",
                            response=SimpleNamespace(send_message=AsyncMock()))
    cog = chat.bot.get_cog("HelpCommands")
    await cog.help.callback(cog, inter)
    answer = inter.response.send_message.await_args.kwargs
    assert "`!" not in answer["embed"].description
    assert all(not field.name.startswith("!") for page in answer["view"].pages for field in page.fields)


# ------------------------------------------------------------------ answers
@pytest.mark.asyncio
async def test_answer_is_a_quiet_reply_in_the_language_of_the_server(chat):
    chat.bot.profile_manager.get(1).language = "de"
    answers = await chat.write("!help @everyone")
    assert "@everyone" in answers[0].content and "Befehl" in answers[0].content
    mentions = answers[0].parts["allowed_mentions"]
    assert mentions.everyone is mentions.users is mentions.roles is False
    assert answers[0].parts["reference"] is not None


@pytest.mark.asyncio
async def test_private_answers_delete_themselves(chat, monkeypatch):
    monkeypatch.setattr(message_interaction, "PRIVATE_ANSWER_SECONDS", 0.01)
    private, public = (await chat.write("!pause"))[0], (await chat.write("!play Queen"))[0]
    await asyncio.sleep(0.05)
    private.delete.assert_awaited_once()
    public.delete.assert_not_awaited()


@pytest.mark.asyncio
async def test_private_answers_with_buttons_stay_as_long_as_the_buttons(chat, monkeypatch):
    monkeypatch.setattr(message_interaction, "PRIVATE_ANSWER_SECONDS", 0.01)
    answer = (await chat.write("!queue"))[0]
    await asyncio.sleep(0.05)
    answer.delete.assert_not_awaited()
    answer.parts["view"].stop()
    await asyncio.sleep(0.01)
    answer.delete.assert_awaited_once()


@pytest.mark.asyncio
async def test_an_updated_private_answer_starts_its_time_again(chat, monkeypatch):
    monkeypatch.setattr(message_interaction, "PRIVATE_ANSWER_SECONDS", 0.05)
    sent = SimpleNamespace(edit=AsyncMock(), delete=AsyncMock())
    answer = message_interaction.FadingMessage(sent)
    await asyncio.sleep(0.03)
    await answer.edit(content="done")
    await asyncio.sleep(0.03)
    sent.delete.assert_not_awaited()
    await asyncio.sleep(0.04)
    sent.delete.assert_awaited_once()


@pytest.mark.asyncio
async def test_missing_rights_in_the_channel(chat):
    chat.rights = discord.Permissions(send_messages=True)
    answers = await chat.write("!skip")
    assert "Embed Links" in answers[0].content and "embed" not in answers[0].parts
    chat.rights = discord.Permissions.none()
    assert await chat.write("!skip") == []
    chat.player.skip.assert_not_awaited()


@pytest.mark.asyncio
async def test_errors_get_the_usual_message(chat):
    chat.player.skip.side_effect = RuntimeError("boom")
    assert "Something went wrong" in chat.text(await chat.write("!skip"))


@pytest.mark.asyncio
async def test_usage_is_counted_like_slash_commands(chat):
    chat.bot.dispatch = MagicMock()
    await chat.write("!s")
    name, inter, command = chat.bot.dispatch.call_args.args
    assert (name, inter.guild, command.qualified_name) == ("app_command_completion", chat.guild, "skip")


# ------------------------------------------------------------------ message content intent
@pytest.mark.asyncio
@pytest.mark.parametrize("answer, expected", [
    ({"flags": 1 << 18}, True), ({"flags": 1 << 19}, True), ({"flags": 1 << 15}, False), ({}, False), (RuntimeError("down"), False),
])
async def test_the_bot_asks_whether_it_may_read_messages(answer, expected):
    http = SimpleNamespace(application_info=AsyncMock(side_effect=[answer]))
    assert await main.may_read_messages(http) is expected


@pytest.mark.asyncio
@pytest.mark.parametrize("wanted, granted, expected", [(True, True, True), (True, False, False), (False, True, False)])
async def test_the_bot_starts_without_the_intent(monkeypatch, wanted, granted, expected):
    started = []
    http = MagicMock(static_login=AsyncMock(), request=AsyncMock(return_value=[]), close=AsyncMock())
    monkeypatch.setattr("discord.http.HTTPClient", lambda **_: http)
    monkeypatch.setattr(main, "may_read_messages", AsyncMock(return_value=granted))
    monkeypatch.setattr(main.INTENTS, "message_content", wanted)
    monkeypatch.setattr(main, "VectoBeat", lambda **_: SimpleNamespace(
        start=AsyncMock(side_effect=lambda _token: started.append(main.INTENTS.message_content))))
    await main._fetch_exact_guild_count_and_run("token")
    assert started == [expected]


@pytest.mark.asyncio
async def test_no_messages_are_kept_in_memory():
    bot = main.VectoBeat()
    assert bot._connection._messages is None
    await bot.on_message(MagicMock())  # the text commands of discord.py are not used
