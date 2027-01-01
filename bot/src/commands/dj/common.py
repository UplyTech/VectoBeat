"""Values that several files of this folder share."""

from __future__ import annotations

from src.utils.i18n import mark

# What the log says about each action. The website records the short names without a prefix.
ACTION_LABELS = {
    "skip": mark("skipped a song"),
    "voteskip": mark("skipped a song by vote"),
    "stop": mark("stopped the music"),
    "pause": mark("paused the music"),
    "resume": mark("continued the music"),
    "volume": mark("changed the volume"),
    "loop": mark("changed what repeats"),
    "timeshift": mark("jumped within the song"),
    "replay": mark("started the song again"),
    "remove": mark("removed a song"),
    "clear": mark("emptied the queue"),
    "shuffle": mark("shuffled the queue"),
    "move": mark("moved a song"),
    "playlist-load": mark("loaded a playlist"),
    "playlist-replace": mark("replaced the queue with a playlist"),
    "config-add-role": mark("added a DJ role"),
    "config-remove-role": mark("removed a DJ role"),
    "config-clear-roles": mark("removed all DJ roles"),
}
