"""Values that several files of this folder share."""

import discord

ROW, TEXT, CONTAINER, SECTION, GALLERY, FILE = (
    discord.ComponentType[name].value for name in ("action_row", "text_display", "container", "section", "media_gallery", "file"))

def texts(parts):
    """Everything one can read on it."""
    found = []
    for part in parts:
        if part["type"] == TEXT:
            found.append(part["content"])
        found += texts(part.get("components", []))
    return found


def count(parts):
    return sum(1 + count(part.get("components", [])) for part in parts)
