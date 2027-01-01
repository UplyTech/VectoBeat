"""Values that several files of this folder share."""

from __future__ import annotations

import logging
from typing import Any

import discord

from src.utils.i18n import mark

logger = logging.getLogger("VectoBeat.Community")
POLL_SECONDS = 60.0
# Sums of a server are sent at most this often, and only after music has played.
PROGRESS_EVERY = 30
PEOPLE_AT_ONCE = 100
CONNECT_AHEAD = 20.0
PARTIES_AT_ONCE = 5
# Songs between three and six in the morning.
NIGHT_HOURS = ("3", "4", "5")
QUIET = discord.AllowedMentions.none()
METALS = {"bronze": mark("Bronze"), "silver": mark("Silver"), "gold": mark("Gold"), "platinum": mark("Platinum")}
NOTES = {
    "access": mark("Our support would like to look into the Control Panel of **{server}** to help you. It is only possible if you allow it there, and you decide for how long."),
    "always-on": mark("The bot now stays around the clock on **{server}**, also when nobody is in the channel. That holds until plans go on sale."),
    "always-off": mark("The bot does not stay around the clock on **{server}**. If something changes, just ask again."),
}
TRANSLATOR = {
    "in": mark("You now translate VectoBeat into **{language}** with us. Thank you! In the Control Panel you find every text that is still open."),
    "out": mark("This time it did not work out with **{language}**. You can still send suggestions on the website, or sign up again later."),
}
STATES = {
    "open": mark("Open"),
    "planned": mark("Planned"),
    "building": mark("Being built"),
    "done": mark("Done"),
    "declined": mark("Declined"),
}

def short(text: Any, limit: int) -> str:
    value = str(text or "")
    return value if len(value) <= limit else f"{value[: limit - 2].rstrip()} …"
