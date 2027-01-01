"""Achievements, listening parties and roles."""

from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import discord
import pytest
from tests.panel_world import KAYA, MILA, utc

from src.services.panel_errors import PanelError
from src.views.community_view import AchievementView
from tests.community_kit import community


def played(title="Low Tide", requester=None, author="Ana"):
    return {"title": title, "author": author, "duration": 200_000, "uri": "https://x", "artworkUrl": None, "requester": requester}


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
