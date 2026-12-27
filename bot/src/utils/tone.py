"""The sentences the bot says most often, in three tones.

FOR TRANSLATORS: only the sentences in this table have three versions, one line for each tone:
casual, matter-of-fact and with a skull (dry humour). Each of them is an entry of its own in
``src/locales/<language>.json``. Print them side by side with

    python -m src.utils.tone de

A joke does not have to be translated word for word. The ``{placeholders}`` have to stay.
"""

from __future__ import annotations

import sys
from typing import Any, Dict, Tuple

from src.utils.i18n import mark, t

TONES = ("casual", "matter-of-fact", "skull")

SENTENCES: Tuple[Tuple[str, str, str], ...] = (
    # ---- a song begins, waits or ends
    (mark("Playing now"),
     mark("Playback started"),
     mark("💀 It's alive")),
    (mark("Added to the queue"),
     mark("Queued"),
     mark("💀 One more for the crypt")),
    (mark("Skipped"),
     mark("Song skipped"),
     mark("💀 Rest in peace, song")),
    (mark("That was the last song"),
     mark("The queue has ended"),
     mark("💀 The last song has passed away")),
    (mark("I couldn't play this song. It may no longer be available."),
     mark("Playback failed. The song may no longer be available."),
     mark("💀 This song died on the way here. It may no longer be available.")),
    # ---- pause, stop, volume
    (mark("Paused"),
     mark("Playback paused"),
     mark("💀 Playing dead")),
    (mark("Playing again"),
     mark("Playback resumed"),
     mark("💀 Back from the dead")),
    (mark("Stopped"),
     mark("Playback stopped"),
     mark("💀 Deathly silence")),
    (mark("The music is already paused."),
     mark("Playback is already paused."),
     mark("💀 It can't get any quieter, the music is already paused.")),
    (mark("The music is not paused."),
     mark("Playback is not paused."),
     mark("💀 I'm alive already, the music isn't paused.")),
    (mark("Volume set to {level}%"),
     mark("Volume: {level}%"),
     mark("💀 {level}%, let's see who wakes up")),
    # ---- something is missing
    (mark("Nothing is playing right now."),
     mark("No playback at the moment."),
     mark("💀 Quiet as a grave here, nothing is playing.")),
    (mark("The queue is empty."),
     mark("No songs in the queue."),
     mark("💀 The queue is as empty as my skull.")),
    (mark("Join a voice channel first, then I'll come along."),
     mark("Join a voice channel first."),
     mark("💀 I don't haunt empty rooms. Join a voice channel first.")),
    (mark("I'm not in a voice channel."),
     mark("Not connected to a voice channel."),
     mark("💀 I'm resting, not in any voice channel.")),
    (mark("I found nothing for this search."),
     mark("No results for this search."),
     mark("💀 I dug deep and found nothing but bones.")),
    (mark("I couldn't load this song."),
     mark("The song could not be loaded."),
     mark("💀 This song refuses to rise. I couldn't load it.")),
    # ---- votes
    (mark("Skip this song?"),
     mark("Vote: skip this song"),
     mark("💀 Bury this song?")),
    (mark("You have already voted."),
     mark("Your vote is already counted."),
     mark("💀 One life, one vote. Yours is already counted.")),
    (mark("Join my voice channel to vote."),
     mark("Only listeners in the voice channel can vote."),
     mark("💀 Ghosts can't vote. Join my voice channel.")),
    (mark("This song is already over."),
     mark("The song has already ended."),
     mark("💀 Too late, this song is already gone.")),
    # ---- coming and going
    (mark("I'm here"),
     mark("Connected"),
     mark("💀 I have risen")),
    (mark("I left the voice channel"),
     mark("Disconnected"),
     mark("💀 Back to my coffin")),
    (mark("That's it for today. See you next time!"),
     mark("The session has ended."),
     mark("💀 I'm going back underground. See you next time!")),
    (mark("That was your evening"),
     mark("Session summary"),
     mark("💀 Here lies your evening")),
    # ---- favourites
    (mark("Saved to your favorites."),
     mark("Added to favorites."),
     mark("💀 Yours until death and beyond. Saved to your favorites.")),
)

_ROWS: Dict[str, Tuple[str, str, str]] = {row[0]: row for row in SENTENCES}


def tone_of(bot: Any, guild_id: Any) -> str:
    """Return the tone of a server from the settings already in memory."""
    try:
        tone = bot.server_settings.cached_state(guild_id).settings.get("botTone")
    except AttributeError:
        return TONES[0]
    return tone if tone in TONES else TONES[0]


def say(bot: Any, guild_id: Any, text: str, lang: str, **values: Any) -> str:
    """Translate a text like ``t``, in the tone of the server if it is in the table. ``text`` is the casual version."""
    row = _ROWS.get(text)
    return t(row[TONES.index(tone_of(bot, guild_id))] if row else text, lang, **values)


def main(arguments: list[str]) -> int:
    if len(arguments) != 1:
        print("Usage: python -m src.utils.tone <language>")
        return 2
    for row in SENTENCES:
        for tone, text in zip(TONES, row):
            print(f"{tone:>15}  {text}\n{'':>15}  → {t(text, arguments[0])}")
        print()
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
