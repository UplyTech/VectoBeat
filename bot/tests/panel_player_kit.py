"""Values that several files of this folder share."""

from types import SimpleNamespace


def found(*tracks, kind="SEARCH", name=None):
    return SimpleNamespace(load_type=kind, tracks=list(tracks), playlist_info=SimpleNamespace(name=name))
