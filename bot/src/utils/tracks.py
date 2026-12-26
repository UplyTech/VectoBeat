"""Helpers for working with Lavalink track metadata."""

from __future__ import annotations

from typing import Union, TYPE_CHECKING

from src.utils.i18n import mark

if TYPE_CHECKING:
    from lavalink import AudioTrack, DeferredAudioTrack

# What the player repeats, by the mode number Lavalink uses.
LOOP_NAMES = {0: mark("Off"), 1: mark("Song"), 2: mark("Queue")}


def source_name(track: Union["AudioTrack", "DeferredAudioTrack"]) -> str:
    """Return the lower-case source identifier for a Lavalink track."""

    raw = getattr(track, "source_name", None) or getattr(track, "sourceName", None)
    if isinstance(raw, str):
        return raw.lower()
    return "unknown"
