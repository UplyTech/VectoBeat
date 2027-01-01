"""Values that several files of this folder share."""

from types import SimpleNamespace
from unittest.mock import AsyncMock

from tests.session_world import song

from src.services.extra.bot import RIGHTS, ExtraBot
from src.services.extra_bots import ExtraBots

MAIN = 99

def client_with(players):
    return SimpleNamespace(player_manager=SimpleNamespace(get=lambda guild_id: players.get(guild_id), players=players))


class Extra:
    """A further bot without Discord."""

    may_join, player = ExtraBot.may_join, ExtraBot.player

    def __init__(self, number, channels=(10, 11, 12), on_server=True):
        self.number, self.players = number, {}
        self.user = SimpleNamespace(id=100 + number, display_name=f"VectoBeat {number}")
        self.lavalink = client_with(self.players)
        self.guild = SimpleNamespace(id=1, me=f"me{number}", voice_client=None, get_channel=lambda ident: self.channels.get(ident))
        self.channels = {ident: SimpleNamespace(id=ident, guild=self.guild, permissions_for=lambda _me: RIGHTS) for ident in channels}
        self.on_server = on_server
        self.session = SimpleNamespace(messages=SimpleNamespace(owns=AsyncMock(return_value=False)))
        self.invite = f"https://discord.test/{number}"

    def get_guild(self, _guild_id):
        return self.guild if self.on_server else None

    def play_in(self, channel_id):
        self.players[1] = SimpleNamespace(guild_id=1, is_connected=True, channel_id=channel_id, paused=False, current=song("Elsewhere"), fetch=lambda _key: None)


def team(*bots, main_in=None, plan="pro"):
    main = SimpleNamespace(server_settings=SimpleNamespace(known_tier=lambda _guild_id: plan), user=SimpleNamespace(id=MAIN, display_name="VectoBeat"), lavalink=client_with({}))
    main.extras = ExtraBots(main, [], [])
    main.extras.bots = list(bots)
    if main_in:
        main.lavalink.player_manager.players[1] = SimpleNamespace(is_connected=True, channel_id=main_in, paused=False, current=song(), fetch=lambda _key: None)
    return main, main.extras

GUILD = SimpleNamespace(id=1)
