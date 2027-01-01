"""The music quiz."""

import asyncio
from unittest.mock import AsyncMock

import pytest
from tests.session_world import song

from src.commands.quiz_commands import QuizCommands
from src.services import quiz_service as quiz_view
from src.services.quiz import titles as quiz_titles
from tests.discover_kit import interaction, world


# ------------------------------------------------------------------ quiz
@pytest.fixture
def quiz(world, monkeypatch):
    monkeypatch.setattr(quiz_view, "ANSWER_SECONDS", 0.05)
    monkeypatch.setattr(quiz_view, "REVEAL_SECONDS", 0)
    world.player.play = AsyncMock(side_effect=lambda track, **_: setattr(world.player, "current", track))
    return world


@pytest.mark.asyncio
async def test_a_quiz_counts_points_and_puts_the_music_back(quiz):
    world, before = quiz, quiz.player.current
    queue = list(world.player.queue)
    game = quiz_view.Quiz(world.bot, world.player, world.text, [song(name) for name in "ABCDEF"], rounds=2, lang="en")

    async def guess():
        for _round in range(2):
            while game.answer_id is None:
                await asyncio.sleep(0)
            world.answer = game.choices.index(game.song.title)
            assert game.song.title not in str(world.text.messages[max(world.text.messages)]["view"].embed.description)
            assert await game.guess(7, world.answer) == "counted"
            assert await game.guess(7, world.answer) == "again"
            assert await game.guess(8, world.answer) == "counted"
            assert await game.guess(9, (world.answer + 1) % 4) == "counted"
            current = game.answer_id
            while game.answer_id == current:
                await asyncio.sleep(0.005)

    await asyncio.gather(game.run(), guess())
    text = world.text.text()
    assert game.points == {7: 4, 8: 2}  # the first right answer counts twice
    assert text.index("<@7>") < text.index("<@8>") and "<@9>" not in text
    assert world.player.current is before and world.player.queue == queue
    assert world.player.play.await_args.kwargs == {"start_time": 50_000}
    assert world.player.fetch("quiz") is None


@pytest.mark.asyncio
async def test_songs_added_meanwhile_wait_until_after_the_quiz(quiz):
    world = quiz
    game = quiz_view.Quiz(world.bot, world.player, world.text, [song(name) for name in "ABCD"], rounds=1, lang="en")
    task = asyncio.create_task(game.run())
    await asyncio.sleep(0.01)
    assert world.player.fetch("quiz") is game and world.player.queue == []
    world.player.queue.append(song("Wish"))
    await task
    assert [track.title for track in world.player.queue] == ["Two", "Three", "Four", "Five", "Wish"]


@pytest.mark.asyncio
async def test_stop_ends_a_quiz_without_music(quiz):
    world = quiz
    game = quiz_view.Quiz(world.bot, world.player, world.text, [song(name) for name in "ABCDEF"], rounds=5, lang="en")
    task = asyncio.create_task(game.run())
    await asyncio.sleep(0.01)
    game.end(restore=False)
    world.player.queue.clear()
    await asyncio.wait_for(task, 1)
    assert world.player.queue == [] and world.player.fetch("quiz") is None


@pytest.mark.asyncio
async def test_a_quiz_needs_songs_and_only_runs_once(quiz):
    world = quiz
    cog = QuizCommands(world.bot)
    world.bot.panel._starter_songs = AsyncMock(return_value=[song("A"), song("A"), song("B")])
    inter = interaction(world)
    await cog.start.callback(cog, inter, "party", None, 3)
    assert "not enough" in inter.followup.send.await_args.kwargs["view"].text.lower()
    world.player.store("quiz", object())
    inter = interaction(world)
    await cog.start.callback(cog, inter, "party", None, 3)
    assert "already" in inter.response.send_message.await_args.kwargs["view"].text


@pytest.mark.parametrize("title, short", [("Song (Official Video)", "Song"), ("Song [HD] ft. X", "Song ft. X"), ("(Intro)", "(Intro)")])
def test_quiz_titles_are_tidied(title, short):
    assert quiz_titles.tidy_title(title) == short
