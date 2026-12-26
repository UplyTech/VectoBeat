"""The five questions of /welcome, written to the bot in one request."""

from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest

from src.services.panel_service import PanelError
from src.services.profile_service import GuildProfileManager, start_volume
from tests.test_panel_service import make, track


def song(title, duration=200_000, **extra):
    return SimpleNamespace(**{**vars(track(title, duration)), "identifier": title, "is_stream": False, **extra})


def role(role_id, name="Crew", default=False, managed=False):
    return SimpleNamespace(id=role_id, name=name, colour="#111111", members=[], managed=managed, is_default=lambda: default)


def prepare(tmp_path, **options):
    service, bot, player = make(**options)
    bot.profile_manager = GuildProfileManager(path=tmp_path / "profiles.json")
    bot.server_settings.global_default_volume.return_value = None
    bot.dj_permissions.config.return_value = SimpleNamespace(roles=[5], audit=[])
    bot.dj_permissions.set_roles = AsyncMock()
    bot.user.id = 99
    guild = bot.guilds[0]
    guild.roles = [role(1, "@everyone", default=True), role(5), role(6), role(7, "Other bot", managed=True)]
    bot.playlist_service.load_playlist = AsyncMock(return_value=([], None))
    bot.playlist_service.save_playlist = AsyncMock(side_effect=lambda _guild, _name, tracks, **_: len(tracks))
    return service, bot, player


@pytest.mark.asyncio
async def test_setup_lists_what_can_be_chosen(tmp_path):
    service, _bot, _player = prepare(tmp_path)
    answer = await service.handle(1, "setup", {})
    assert [entry["id"] for entry in answer["channels"]] == ["11"]
    assert [entry["id"] for entry in answer["roles"]] == ["6", "5"]
    assert answer["djRoles"] == ["5"]
    assert (answer["volume"], answer["autoplay"], answer["homeChannelId"]) == (100, False, None)


@pytest.mark.asyncio
async def test_answers_are_stored(tmp_path):
    service, bot, player = prepare(tmp_path)
    await service.handle(1, "setup-save", {"channelId": "11", "djRoles": ["6"], "volume": 45, "autoplay": True})
    again = GuildProfileManager(path=tmp_path / "profiles.json")
    await again.load()
    profile = again.get(1)
    assert (profile.home_channel_id, profile.default_volume, profile.autoplay) == ("11", 45, True)
    bot.dj_permissions.set_roles.assert_awaited_once_with(1, [6])
    player.store.assert_called_with("autoplay_enabled", True)


@pytest.mark.asyncio
async def test_skipped_questions_change_nothing(tmp_path):
    service, bot, _player = prepare(tmp_path)
    await bot.profile_manager.update(1, volume=70, autoplay=True, home_channel_id="11")
    await service.handle(1, "setup-save", {"actorId": "42"})
    profile = bot.profile_manager.get(1)
    assert (profile.home_channel_id, profile.default_volume, profile.autoplay) == ("11", 70, True)
    bot.dj_permissions.set_roles.assert_not_awaited()
    await service.handle(1, "setup-save", {"channelId": None})
    assert bot.profile_manager.get(1).home_channel_id == ""


@pytest.mark.asyncio
@pytest.mark.parametrize("data, code", [({"channelId": "404"}, "channel_missing"), ({"djRoles": ["7"]}, "role_missing"), ({"djRoles": []}, "role_missing")])
async def test_nothing_is_stored_when_one_answer_is_out_of_date(tmp_path, data, code):
    service, bot, _player = prepare(tmp_path)
    with pytest.raises(PanelError, match=code):
        await service.handle(1, "setup-save", {"volume": 10, **data})
    assert bot.profile_manager.get(1).default_volume == 100
    bot.dj_permissions.set_roles.assert_not_awaited()


@pytest.mark.asyncio
async def test_starter_playlist_takes_songs_from_every_search(tmp_path):
    service, bot, _player = prepare(tmp_path)
    found = {
        "ytsearch:one": [song("A"), song("Radio", is_stream=True), song("Ten hours", 36_000_000), song("B")],
        "ytsearch:two": [song("A"), song("C")],
    }
    bot.lavalink.get_tracks.side_effect = lambda query: SimpleNamespace(tracks=found[query])
    answer = await service.handle(1, "setup-save", {"playlist": {"name": "start", "queries": ["one", "two"]}, "actorId": "42"})
    assert answer["playlist"] == {"name": "start", "status": "saved", "count": 3}
    args = bot.playlist_service.save_playlist.await_args
    assert [entry.title for entry in args.args[2]] == ["A", "B", "C"]
    assert args.args[2][0].requester == 42
    assert args.kwargs["metadata"] == {"createdBy": "welcome"}


@pytest.mark.asyncio
@pytest.mark.parametrize("meta, status", [(None, "kept"), ({"createdBy": "welcome"}, "saved")])
async def test_a_playlist_made_by_people_is_not_replaced(tmp_path, meta, status):
    service, bot, _player = prepare(tmp_path)
    bot.playlist_service.load_playlist.return_value = ([song("Mine")], meta)
    bot.lavalink.get_tracks.return_value = SimpleNamespace(tracks=[song("A")])
    answer = await service.handle(1, "setup-save", {"playlist": {"name": "start", "queries": ["one"]}})
    assert answer["playlist"]["status"] == status


@pytest.mark.asyncio
async def test_a_failed_search_does_not_lose_the_other_answers(tmp_path):
    service, bot, _player = prepare(tmp_path)
    bot.lavalink.get_tracks.side_effect = RuntimeError
    answer = await service.handle(1, "setup-save", {"volume": 30, "playlist": {"name": "start", "queries": ["one"]}})
    assert answer["playlist"]["status"] == "failed"
    assert bot.profile_manager.get(1).default_volume == 30


@pytest.mark.asyncio
async def test_a_chosen_volume_beats_the_shared_default(tmp_path):
    _service, bot, _player = prepare(tmp_path)
    bot.server_settings.global_default_volume.return_value = 80
    assert start_volume(bot, 1) == 80
    await bot.profile_manager.update(1, volume=0)
    assert start_volume(bot, 1) == 0


@pytest.mark.asyncio
@pytest.mark.parametrize("people, expected", [({"home": 1, "other": 3}, "home"), ({"other": 1}, "other"), ({}, "home")])
async def test_music_started_in_the_browser_goes_to_the_usual_channel(tmp_path, people, expected):
    """People are counted by voice state, because the bot keeps no members in memory."""
    service, bot, player = prepare(tmp_path, connected=False)
    def channel(channel_id, name):
        states = {number: object() for number in range(people.get(name, 0))}
        return SimpleNamespace(id=channel_id, name=name, members=[], voice_states=states, connect=AsyncMock(),
                               permissions_for=lambda _me: SimpleNamespace(connect=True, speak=True))
    channels = [channel(11, "home"), channel(12, "other")]
    bot.guilds[0].voice_channels = channels
    bot.lavalink.player_manager.create.return_value = player
    await bot.profile_manager.update(1, volume=40, home_channel_id="11")
    await service._connect(bot.guilds[0], None)
    assert [entry.name for entry in channels if entry.connect.await_count] == [expected]
    player.set_volume.assert_awaited_once_with(40)
