"""Support on Discord: first the answer that mostly helps, then a ticket, and answers as a private message."""

from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import discord
import pytest

from src.commands.support_commands import SupportCommands
from src.services.bot_options import stays_connected
from src.services.watch_service import Watch
from src.utils.support_topics import TOPICS
from src.views.support_view import ReplyModal, ReplyTicket, TicketModal, TopicView, WriteView
from tests.test_community import community

TICKET = "2705dc00-1102-4e15-aea2-dc037e76f921"


def inter(bot, guild=True):
    interaction = MagicMock(locale="en-US", guild_locale=None, client=bot)
    interaction.user = SimpleNamespace(id=42, display_name="Kaya")
    interaction.guild = SimpleNamespace(id=1, name="Friday Lounge") if guild else None
    interaction.response = MagicMock(send_message=AsyncMock(), edit_message=AsyncMock(), send_modal=AsyncMock(), defer=AsyncMock())
    interaction.followup = MagicMock(send=AsyncMock())
    return interaction


@pytest.mark.asyncio
async def test_the_command_asks_first_and_answers_only_to_this_person():
    _service, bot, *_rest = community()
    interaction = inter(bot)
    await SupportCommands.ticket.callback(SupportCommands(bot), interaction)
    call = interaction.response.send_message.call_args.kwargs
    assert call["ephemeral"] is True and isinstance(call["view"], TopicView)
    assert len(call["view"].children[0].options) == len(TOPICS) <= 25


@pytest.mark.asyncio
async def test_a_topic_shows_the_article_and_says_what_goes_along():
    _service, bot, *_rest = community()
    interaction = inter(bot)
    await TopicView("en").show(interaction, TOPICS[1])
    call = interaction.response.edit_message.call_args.kwargs
    assert "No titles and no names" in call["view"].embed.description
    links = [child.url for child in call["view"].children if getattr(child, "url", None)]
    assert links and links[0].endswith(f"/guide/{TOPICS[1].article}")
    assert sum(1 for child in call["view"].children if not getattr(child, "url", None)) == 2
    outside = WriteView(TOPICS[1], "en", server=False)
    assert sum(1 for child in outside.children if not getattr(child, "url", None)) == 1, "without a server there is no state to send"


@pytest.mark.asyncio
@pytest.mark.parametrize("answer,words", [({"id": TICKET}, "We have it"), (None, "support-desk")])
async def test_a_ticket_goes_to_the_website(answer, words):
    service, bot, *_rest, sent = community()
    service.ask = AsyncMock(return_value=answer)
    interaction = inter(bot)
    modal = TicketModal(TOPICS[1], "en", with_state=True)
    modal.words._value = "No sound"
    await modal.on_submit(interaction)
    assert service.ask.call_args.args == ("ticket-open",)
    assert service.ask.call_args.kwargs == {"userId": "42", "name": "Kaya", "topic": TOPICS[1].id, "message": "No sound", "withState": True, "guildId": "1", "guildName": "Friday Lounge"}
    assert words in interaction.followup.send.call_args.kwargs["view"].text
    assert interaction.followup.send.call_args.kwargs["ephemeral"] is True


@pytest.mark.asyncio
async def test_an_answer_arrives_as_a_private_message_with_a_button_to_reply():
    errand = {"id": "e1", "kind": "support-answer", "data": {"ticketId": TICKET, "userId": "42", "name": "Kim", "subject": "No sound", "body": "Try /permissions"}}
    service, bot, _home, _channels, user, sent = community({"poll": {"errands": [errand]}})
    await service.poll()
    call = user.send.call_args.kwargs
    assert "Try /permissions" in call["view"].embed.description
    button = next(child for child in call["view"].children if isinstance(child, ReplyTicket))
    assert button.item.custom_id == f"vb:ticket:{TICKET}"
    interaction = inter(bot, guild=False)
    await button.callback(interaction)
    modal = interaction.response.send_modal.call_args.args[0]
    assert isinstance(modal, ReplyModal)
    modal.words._value = "Works now"
    await modal.on_submit(interaction)
    assert ("ticket-reply", {"userId": "42", "name": "Kaya", "ticketId": TICKET, "message": "Works now"}) in sent


@pytest.mark.asyncio
async def test_closed_private_messages_are_reported_back():
    errand = {"id": "e1", "kind": "support-answer", "data": {"ticketId": TICKET, "userId": "42", "name": "Kim", "subject": "No sound", "body": "Hello"}}
    service, _bot, _home, _channels, user, sent = community({"poll": {"errands": [errand]}})
    user.send.side_effect = discord.Forbidden(SimpleNamespace(status=403, reason="x"), "x")
    await service.poll()
    assert ("ticket-undelivered", {"ticketId": TICKET}) in sent
    assert sent[-1][0] == "done"


@pytest.mark.asyncio
@pytest.mark.parametrize("note", ["access", "always-on", "always-off"])
async def test_notes_name_the_server_and_link_to_the_panel(note):
    errand = {"id": "e1", "kind": "support-note", "data": {"note": note, "userId": "42", "server": "Friday Lounge", "path": "/control-panel?guild=1"}}
    service, _bot, _home, _channels, user, _sent = community({"poll": {"errands": [errand]}})
    await service.poll()
    call = user.send.call_args.kwargs
    assert "Friday Lounge" in call["view"].embed.description
    assert call["view"].children[0].url.endswith("/control-panel?guild=1")


@pytest.mark.asyncio
async def test_the_same_failure_on_many_servers_is_reported_once():
    service, bot, *_rest, sent = community()
    now = [0.0]
    watch = Watch(bot, clock=lambda: now[0])
    for guild in (1, 1, 1, 2, 3, 4):
        await watch.failed(guild)
    assert sent == []
    await watch.failed(5)
    await watch.failed(6)
    assert sent == [("many-failures", {"servers": 5})]
    now[0] = 7200
    for guild in range(5):
        await watch.failed(guild)
    assert len(sent) == 2


@pytest.mark.asyncio
async def test_a_website_that_is_away_wakes_the_team_after_three_misses():
    _service, bot, *_rest = community()
    watch = Watch(bot, webhook="https://discord.com/api/webhooks/1/x")
    watch.post = AsyncMock()
    watch.website_answers = AsyncMock(side_effect=[False, False, False, False, True, True])
    for _ in range(6):
        await watch.look()
    texts = [call.args[0] for call in watch.post.call_args_list]
    assert len(texts) == 2 and "website" in texts[0].lower()


@pytest.mark.asyncio
async def test_around_the_clock_counts_for_a_free_server_that_was_granted():
    bot = SimpleNamespace(server_settings=SimpleNamespace(get_settings=AsyncMock(return_value=SimpleNamespace(tier="free", settings={"stayConnected": True, "aroundTheClock": True}))))
    assert await stays_connected(bot, 1) is True
    bot.server_settings.get_settings.return_value.settings.pop("aroundTheClock")
    assert await stays_connected(bot, 1) is False
