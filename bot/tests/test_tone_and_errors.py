"""Three tones, short errors for everybody, and how many votes a skip needs."""

from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest

from src.services.server_settings_service import ServerSettingsService
from src.configs.sections.services import ControlPanelAPIConfig
from src.services.voting.rules import votes_needed
from src.utils import i18n
from src.utils import language_files
from src.utils.replies import ERROR_SECONDS, send_short, short_answer
from src.utils.tone import SENTENCES, TONES, say
from src.services.bot_options import option, stays_connected

NOTHING = "Nothing is playing right now."


def bot_with(tier="free", **stored):
    settings = ServerSettingsService(ControlPanelAPIConfig(enabled=False))
    state = settings._state_from_payload({"tier": tier, "settings": stored})
    settings.get_settings = AsyncMock(return_value=state)
    settings.cached_state = lambda _guild: state
    return SimpleNamespace(server_settings=settings)


def test_every_sentence_has_three_different_versions_in_both_languages():
    assert 20 <= len(SENTENCES) <= 30
    for row in SENTENCES:
        assert len(row) == len(TONES) and len(set(row)) == len(TONES)
        assert len({frozenset(language_files.placeholders(text)) for text in row}) == 1
        for text in row:
            assert text in i18n._catalogues["de"], text


@pytest.mark.parametrize("tone, start", [("casual", NOTHING), ("matter-of-fact", "No playback"), ("skull", "💀"), ("???", NOTHING)])
def test_the_server_chooses_the_tone(tone, start):
    assert say(bot_with(botTone=tone), 1, NOTHING, "en").startswith(start)


def test_other_texts_and_bots_without_settings_keep_the_text():
    assert say(bot_with(botTone="skull"), 1, "Queue", "de") == "Warteschlange"
    assert say(SimpleNamespace(), 1, NOTHING, "en") == NOTHING


def interaction(bot, done=False):
    message = SimpleNamespace(delete=AsyncMock())
    return SimpleNamespace(
        client=bot, guild=SimpleNamespace(id=1), locale="de", guild_locale="en-US",
        response=SimpleNamespace(is_done=lambda: done, send_message=AsyncMock()),
        followup=SimpleNamespace(send=AsyncMock(return_value=message)), sent=message,
    )


@pytest.mark.asyncio
async def test_an_error_is_public_short_and_goes_away():
    inter = interaction(bot_with())
    await short_answer(inter, NOTHING)
    call = inter.response.send_message.await_args
    assert call.kwargs["view"].text == NOTHING  # the language of the server, because everybody reads it
    assert call.kwargs["delete_after"] == ERROR_SECONDS == 10
    assert "ephemeral" not in call.kwargs and call.kwargs["allowed_mentions"].roles is False


@pytest.mark.asyncio
async def test_after_a_first_answer_it_is_deleted_as_well():
    inter = interaction(bot_with(), done=True)
    await send_short(inter, "Hm.")
    inter.sent.delete.assert_awaited_once_with(delay=ERROR_SECONDS)


@pytest.mark.parametrize("listeners, percent, needed", [
    (1, 50, 1), (2, 50, 2), (3, 50, 2), (4, 50, 3), (5, 50, 3), (10, 10, 2), (3, 10, 1), (4, 100, 4), (1, 100, 1), (0, 50, 1), (4, 25, 2),
])
def test_votes_needed(listeners, percent, needed):
    assert votes_needed(listeners, percent) == needed


@pytest.mark.asyncio
async def test_options_have_defaults_and_wrong_values_do_no_harm():
    bot = bot_with()
    names = ("playerMessage", "botTone", "leaveAfterMinutes", "channelStatus", "voteSkipPercent", "eveningSummary", "takeTurns", "blockExplicit", "streamerMode")
    assert [await option(bot, 1, name) for name in names] == ["one", "casual", 5, False, 50, "summary", False, False, False]
    wrong = bot_with(playerMessage="ten", voteSkipPercent=500, leaveAfterMinutes="x")
    assert [await option(wrong, 1, name) for name in ("playerMessage", "voteSkipPercent", "leaveAfterMinutes")] == ["one", 100, 5]
    assert await option(SimpleNamespace(), 1, "playerMessage") == "one"
    broken = bot_with()
    broken.server_settings.get_settings.side_effect = RuntimeError
    assert await option(broken, 1, "eveningSummary") == "summary"


@pytest.mark.asyncio
@pytest.mark.parametrize("tier, on, stays", [("free", True, False), ("starter", True, True), ("pro", False, False)])
async def test_staying_around_the_clock_comes_with_starter(tier, on, stays):
    assert await stays_connected(bot_with(tier, stayConnected=on), 1) is stays
