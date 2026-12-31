"""Issue #80: with PAYMENTS_ENABLED off the bot offers no checkout links."""

import asyncio
from types import SimpleNamespace

from src.commands.membership_commands import MembershipCommands
from src.utils.payments import PAYMENTS_SOON_MESSAGE, payments_enabled


class _Response:
    def __init__(self):
        self.sent = []

    async def send_message(self, content=None, **kwargs):
        self.sent.append((content, kwargs))

    async def defer(self, **kwargs):
        self.sent.append(("defer", kwargs))


class _Followup:
    def __init__(self):
        self.sent = []

    async def send(self, content=None, **kwargs):
        self.sent.append((content, kwargs))


def _inter(locale="en-GB"):
    return SimpleNamespace(
        client=SimpleNamespace(),
        locale=locale,
        guild_locale=None,
        guild=SimpleNamespace(id=1, name="Guild"),
        user=SimpleNamespace(id=2, display_name="User", global_name=None),
        response=_Response(),
        followup=_Followup(),
    )


def test_switch_is_off_unless_set_to_true_or_1():
    assert payments_enabled({}) is False
    assert payments_enabled({"PAYMENTS_ENABLED": "false"}) is False
    assert payments_enabled({"PAYMENTS_ENABLED": "yes"}) is False
    assert payments_enabled({"PAYMENTS_ENABLED": "true"}) is True
    assert payments_enabled({"PAYMENTS_ENABLED": " 1 "}) is True


def test_checkout_command_answers_coming_soon_without_a_stripe_link(monkeypatch):
    monkeypatch.delenv("PAYMENTS_ENABLED", raising=False)
    cog = MembershipCommands(SimpleNamespace())

    async def _no_checkout(**_kwargs):
        raise AssertionError("checkout must not be started while payments are off")

    cog._create_checkout_link = _no_checkout
    inter = _inter()
    choice = SimpleNamespace(name="Pro", value="pro")
    cycle = SimpleNamespace(name="Monthly", value="monthly")
    asyncio.run(MembershipCommands.checkout.callback(cog, inter, choice, cycle, "fan@example.org"))
    [(_content, answer)] = inter.response.sent
    assert answer["view"].text == PAYMENTS_SOON_MESSAGE and answer["ephemeral"] is True
    assert inter.followup.sent == []


def test_status_command_shows_no_pricing_or_checkout_while_off(monkeypatch):
    monkeypatch.delenv("PAYMENTS_ENABLED", raising=False)

    class _Settings:
        async def tier(self, _guild_id):
            return "free"

    cog = MembershipCommands(SimpleNamespace(server_settings=_Settings()))
    inter = _inter()
    asyncio.run(MembershipCommands.status.callback(cog, inter))
    _content, kwargs = inter.followup.sent[-1]
    urls = [item.url for item in kwargs["view"].children]
    assert not any("/pricing" in url for url in urls)
    assert kwargs["view"].embed.description == PAYMENTS_SOON_MESSAGE
    assert "/membership checkout" not in kwargs["view"].embed.description
