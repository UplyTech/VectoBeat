"""The bridge between our Discord server and the website: errands, consent, achievements and parties."""

from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import discord
import pytest

from src.views.community_view import ForumChoice, IdeaVote
from tests.community_kit import FORUM, IDEAS, community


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
