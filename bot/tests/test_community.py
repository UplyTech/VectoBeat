"""The bridge between our Discord server and the website: errands, consent, achievements and parties."""

from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import discord
import pytest

from src.configs.schema import CommunityConfig, ControlPanelAPIConfig
from src.services.community_service import CommunityService
from src.services.panel_errors import PanelError
from src.views.community_view import AchievementView, ForumChoice, IdeaVote
from tests.panel_world import KAYA, MILA, utc, world

FORUM, IDEAS = 700, 701


def played(title="Low Tide", requester=None, author="Ana"):
    return {"title": title, "author": author, "duration": 200_000, "uri": "https://x", "artworkUrl": None, "requester": requester}


def community(answers=None, *, notice="private", roles=None):
    """Return the service, the bot and what was sent to the website."""
    panel, bot, player = world()
    home = bot.guilds[0]
    channels = {}
    for channel_id in (FORUM, IDEAS):
        channel = MagicMock(spec=discord.TextChannel, id=channel_id)
        message = MagicMock(id=channel_id + 1000)
        message.create_thread = AsyncMock(return_value=MagicMock(id=9000, send=AsyncMock()))
        channel.send = AsyncMock(return_value=message)
        channels[channel_id] = channel
    home.get_channel = channels.get
    home.owner_id = 77
    user = MagicMock(send=AsyncMock())
    bot.fetch_user = AsyncMock(return_value=user)
    bot.get_guild = lambda guild_id: home if guild_id == home.id else None
    bot.panel = panel
    bot.server_settings.get_settings = AsyncMock(return_value=SimpleNamespace(tier="free", settings={"achievementNotice": notice}))
    service = CommunityService(bot, CommunityConfig(guild_id=home.id, forum_channel_id=FORUM, ideas_channel_id=IDEAS, roles=roles or {}), ControlPanelAPIConfig(enabled=True))
    sent = []

    async def ask(action, **data):
        sent.append((action, data))
        return (answers or {}).get(action, {"ok": True})

    service.ask = ask
    bot.community = service
    return service, bot, home, channels, user, sent


@pytest.mark.asyncio
async def test_a_question_becomes_a_thread_that_says_what_happens_with_answers():
    errand = {"id": "e1", "kind": "thread", "data": {"title": "No sound", "body": "@everyone help", "path": "/forum/a/b"}}
    service, _bot, _home, channels, _user, sent = community({"poll": {"errands": [errand]}})
    await service.poll()
    send = channels[FORUM].send
    assert "/forum/a/b" in send.call_args.kwargs["view"].text and send.call_args.kwargs["allowed_mentions"].everyone is False
    thread = send.return_value.create_thread.return_value
    assert "without your name" in thread.send.call_args.kwargs["view"].text
    assert [item.item.custom_id for item in thread.send.call_args.kwargs["view"].children if isinstance(item, ForumChoice)] == ["vb:forum:name", "vb:forum:anonymous", "vb:forum:none"]
    assert sent[-1] == ("done", {"id": "e1", "messageId": "9000"})


@pytest.mark.asyncio
async def test_an_errand_that_discord_refuses_is_not_done_and_does_not_stop_the_others():
    errands = [{"id": "e1", "kind": "idea", "data": {"ideaId": "0" * 36, "title": "A", "body": "B", "votes": 1, "status": "open"}},
               {"id": "e2", "kind": "role", "data": {"userId": "5", "role": "unknown", "on": True}}]
    service, _bot, home, channels, _user, sent = community({"poll": {"errands": errands}})
    home.get_role = lambda _id: None
    channels[IDEAS].send.side_effect = discord.HTTPException(SimpleNamespace(status=500, reason="x"), "x")
    await service.poll()
    assert [data["id"] for action, data in sent if action == "done"] == ["e2"]


@pytest.mark.asyncio
async def test_an_article_is_shown_in_the_language_of_the_server():
    words = {"en": {"title": "Quiz night", "excerpt": "Four titles.", "picture": "https://x/en.png"}, "de": {"title": "Quizabend", "excerpt": "Vier Titel.", "picture": "https://x/de.png"}}
    errand = {"id": "e1", "kind": "article", "data": {"path": "/blog/music-quiz", "texts": words}}
    service, bot, _home, channels, _user, sent = community({"poll": {"errands": [errand]}})
    send = channels[IDEAS].send
    await service.poll()
    assert send.await_count == 0 and sent[-1] == ("done", {"id": "e1", "messageId": ""}), "without a channel nothing is posted"
    service.config.blog_channel_id = IDEAS
    bot.profile_manager.get.return_value.language = "de"
    await service.poll()
    parts = send.call_args.kwargs
    assert (parts["view"].embed.title, parts["view"].embed.image.url) == ("Quizabend", "https://x/de.png")
    assert (parts["view"].children[0].label, parts["view"].children[0].url) == ("Artikel lesen", parts["view"].embed.url)
    assert parts["view"].embed.url.endswith("/blog/music-quiz") and parts["allowed_mentions"].everyone is False


@pytest.mark.asyncio
async def test_roles_come_from_the_settings():
    service, _bot, home, _channels, _user, _sent = community(roles={"helper": 55})
    role, member = MagicMock(), MagicMock(add_roles=AsyncMock(), remove_roles=AsyncMock())
    home.get_role = {55: role}.get
    home.fetch_member = AsyncMock(return_value=member)
    await service._role(home, {"userId": "5", "role": "helper", "on": True})
    await service._role(home, {"userId": "5", "role": "helper", "on": False})
    assert member.add_roles.call_args.args == (role,) and member.remove_roles.call_args.args == (role,)


@pytest.mark.asyncio
async def test_buttons_store_the_choice_and_the_vote():
    service, bot, _home, _channels, _user, sent = community({"vote": {"votes": 4, "voted": True}})
    interaction = MagicMock(client=bot, locale="en-US", guild_locale="en-US", user=SimpleNamespace(id=42))
    interaction.response.defer = interaction.followup.send = interaction.edit_original_response = AsyncMock()
    interaction.guild = None
    # The message was sent before the bot used Components V2, so its embed becomes part of the new one.
    interaction.message = SimpleNamespace(embeds=[discord.Embed(title="Dark mode")], components=[], content="")
    await ForumChoice("name", "en").callback(interaction)
    idea = "0" * 8 + "-0000-0000-0000-" + "0" * 12
    await IdeaVote(idea, 3, "en").callback(interaction)
    assert sent == [("choice", {"userId": "42", "replies": "name"}), ("vote", {"userId": "42", "ideaId": idea})]
    views = [call.kwargs["view"] for call in interaction.edit_original_response.call_args_list if "view" in call.kwargs and call.kwargs["view"].children]
    assert views[0].children[0].item.label == "I want that (4)" and views[0].embed.title == "Dark mode"


@pytest.mark.asyncio
async def test_only_messages_in_the_forum_threads_are_read():
    from src.events.community_events import CommunityEvents
    service, bot, _home, _channels, _user, sent = community({"reply": {"state": "taken"}})
    cog = CommunityEvents(bot)

    def message(parent, *, text="Turn it up", robot=False):
        author = SimpleNamespace(id=42, bot=robot, display_name="Kaya")
        return SimpleNamespace(id=5, author=author, webhook_id=None, is_system=lambda: False, content=text, clean_content=text, channel=SimpleNamespace(id=9000, parent_id=parent), add_reaction=AsyncMock())

    for ignored in (message(1), message(FORUM, robot=True), message(FORUM, text="")):
        await cog.on_message(ignored)
    assert sent == []
    taken = message(FORUM)
    await cog.on_message(taken)
    assert sent[0][1]["threadId"] == "9000" and taken.add_reaction.await_count == 1


# ------------------------------------------------------------------ achievements
@pytest.mark.asyncio
async def test_sums_of_a_server_and_people_who_agreed():
    service, bot, home, _channels, _user, sent = community()
    stats = bot.panel.stats
    now = datetime.now(timezone.utc)
    await stats.choose({"actorId": KAYA, "on": True})
    for person in (KAYA, KAYA, MILA):
        await stats.started(home.id, played(requester=person), now)
    sums = await service.server_sums(home.id)
    assert (sums["songs"], sums["repeats"], sums["artists"], sums["evenings"]) == (3, 3, 1, 1)
    service._active = {home.id}
    await service.report_progress()
    people = next(data for action, data in sent if action == "progress")["people"]
    assert people == [{"id": KAYA, "songs": 2, "favorites": 0, "servers": 1}]
    assert await service.people_songs({"ids": [KAYA, MILA, "x"]}) == {KAYA: 2}


@pytest.mark.asyncio
async def test_the_month_changes_with_the_evening_and_not_at_midnight():
    service, bot, home, _channels, _user, _sent = community()
    night = utc(2026, 7, 31, 23, 30)  # half past one in Berlin, already August
    await bot.panel.stats.choose({"actorId": KAYA, "on": True})
    await bot.panel.stats.started(home.id, played(requester=KAYA), night)
    assert await service.people_songs({"ids": [KAYA]}, night) == {KAYA: 1}
    assert await service.people_songs({"ids": [KAYA]}, utc(2026, 8, 1, 12)) == {KAYA: 0}


@pytest.mark.asyncio
async def test_new_years_eve_and_the_night_are_noticed():
    service, bot, home, _channels, _user, _sent = community()
    year = datetime.now(timezone.utc).year - 1
    await bot.panel.stats.started(home.id, played(), utc(year, 12, 31, 20))
    await bot.panel.stats.started(home.id, played("Late"), utc(year, 12, 30, 3))
    # Counting begins with the first song.
    await bot.panel._redis.set(f"panel:stats:{home.id}:since", utc(year, 12, 1).isoformat())
    sums = await service.server_sums(home.id)
    assert (sums["newYear"], sums["nightSongs"]) == (1, 1)


NEWS = [
    {"subject": "person", "userId": "42", "id": "songs", "title": {"en": "On the decks", "de": "Am Plattenteller"}, "how": {"en": "Add 10 songs"}, "metal": "bronze"},
    {"subject": "server", "id": "server-songs", "title": {"en": "Turned up"}, "how": {"en": "100 songs"}, "metal": "bronze"},
]


@pytest.mark.asyncio
@pytest.mark.parametrize("notice, private", [("private", 2), ("silent", 0)])
async def test_the_server_decides_where_achievements_are_told(notice, private):
    service, bot, home, _channels, user, _sent = community(notice=notice)
    await service.deliver(home, NEWS)
    assert user.send.await_count == private
    if private:
        assert [call.args[0] for call in bot.fetch_user.await_args_list] == [42, 77]
        assert "**On the decks** (Bronze)" in user.send.await_args_list[0].kwargs["view"].embed.description
        # Only the person can say that enough is enough, the owner has the setting of the server.
        assert [len(call.kwargs["view"].children) for call in user.send.await_args_list] == [2, 1]


@pytest.mark.asyncio
async def test_in_the_channel_nobody_is_pinged():
    service, bot, home, _channels, user, _sent = community(notice="channel")
    channel = MagicMock(send=AsyncMock())
    bot.session.messages.channel_for = MagicMock(return_value=channel)
    await service.deliver(home, NEWS[:1])
    assert user.send.await_count == 0 and channel.send.call_args.kwargs["allowed_mentions"].users is False
    assert isinstance(channel.send.call_args.kwargs["view"], AchievementView)


@pytest.mark.asyncio
async def test_switching_the_statistics_off_tells_the_website():
    service, bot, _home, _channels, _user, _sent = community()
    service.forget_music = MagicMock()
    await bot.panel.stats.choose({"actorId": KAYA, "on": False})
    service.forget_music.assert_called_once_with(42)


# ------------------------------------------------------------------ listening party, membership
@pytest.mark.asyncio
async def test_a_party_starts_where_somebody_listens():
    service, bot, home, _channels, _user, sent = community()
    bot.panel._connect = AsyncMock(return_value=SimpleNamespace(current="old song"))
    bot.panel.handle = AsyncMock()
    start = (datetime.now(timezone.utc) - timedelta(seconds=1)).isoformat()
    await service._party({"id": "p", "url": "https://x", "startsAt": start, "guilds": [str(home.id), "999"]})
    assert [call.args[1] for call in bot.panel.handle.await_args_list] == ["clear", "play", "skip"]
    assert sent == [("party-played", {"eventId": "p", "guildId": str(home.id)})]
    sent.clear()
    bot.panel._connect.side_effect = PanelError("no_voice_channel")
    await service._party({"id": "p", "url": "https://x", "startsAt": start, "guilds": [str(home.id)]})
    assert sent == []


@pytest.mark.asyncio
async def test_membership_and_the_roles_that_stand_out():
    service, _bot, home, _channels, _user, _sent = community()

    def role(name, position, hoist=True):
        made = MagicMock(position=position, hoist=hoist, managed=False)
        made.name = name
        made.is_default.return_value = False
        return made

    home.get_member = lambda _id: SimpleNamespace(roles=[role("Tester", 1), role("Translator", 2), role("Colour", 3, hoist=False)])
    assert await service.home_member({"actorId": "42"}) == {"member": True, "roles": ["Translator", "Tester"]}
    home.get_member = lambda _id: None
    home.fetch_member = AsyncMock(side_effect=discord.NotFound(SimpleNamespace(status=404, reason="x"), "x"))
    assert await service.home_member({"actorId": "42"}) == {"member": False, "roles": []}
