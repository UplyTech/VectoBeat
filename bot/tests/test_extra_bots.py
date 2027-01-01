"""Further bots: one per voice channel, all of them behave like VectoBeat."""

import pytest

from tests.extra_bots_kit import Extra, GUILD, team


# ---------------------------------------------------------------------- who plays
def test_the_first_channel_gets_vectobeat_and_the_second_a_further_bot():
    two, three = Extra(2), Extra(3)
    _main, bots = team(two, three)
    assert bots.pick(GUILD, 10, starting=True) is None
    _main, bots = team(two, three, main_in=10)
    assert bots.pick(GUILD, 10, starting=True) is None  # it is already there
    assert bots.pick(GUILD, 11, starting=True) is two
    two.play_in(11)
    assert bots.pick(GUILD, 12, starting=True) is three
    three.play_in(12)
    assert bots.pick(GUILD, 13, starting=True) is None  # nobody is left


@pytest.mark.parametrize("plan, comes", [("free", False), ("starter", False), ("pro", True), ("enterprise", True), (None, True)])
def test_further_bots_come_with_pro(plan, comes):
    two = Extra(2)
    _main, bots = team(two, main_in=10, plan=plan)
    assert (bots.pick(GUILD, 11, starting=True) is two) is comes
    assert [row["locked"] for row in bots.board(GUILD)] == [False, not comes]
    two.play_in(11)  # the evening goes on after a change of the plan
    assert bots.pick(GUILD, 11) is two and not bots.board(GUILD)[1]["locked"]


def test_a_command_goes_to_the_bot_in_the_own_channel():
    two = Extra(2)
    two.play_in(11)
    _main, bots = team(two, main_in=10)
    assert bots.pick(GUILD, 11) is two
    assert bots.pick(GUILD, 10) is None and bots.pick(GUILD, None) is None
    _main, bots = team(two)
    assert bots.pick(GUILD, None) is two  # the only one that plays


@pytest.mark.parametrize("extra", [Extra(2, on_server=False), Extra(2, channels=(10,))])
def test_a_bot_that_cannot_come_is_left_out(extra):
    _main, bots = team(extra, main_in=10)
    assert bots.pick(GUILD, 11, starting=True) is None


def test_two_people_at_the_same_moment_get_two_bots():
    two, three = Extra(2), Extra(3)
    _main, bots = team(two, three, main_in=10)
    assert bots.pick(GUILD, 11, starting=True, reserve=True) is two
    assert bots.pick(GUILD, 12, starting=True, reserve=True) is three
    assert bots.pick(GUILD, 11, starting=True, reserve=True) is two
