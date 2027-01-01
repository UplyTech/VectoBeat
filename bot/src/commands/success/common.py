"""Values that several files of this folder share."""

from __future__ import annotations

from typing import TYPE_CHECKING

from discord.ext import commands

from src.utils.i18n import mark

if TYPE_CHECKING:
    from src.services.success_pod_service import SuccessPodService

MSG_UNAVAILABLE = mark("I can't reach your support team right now. Please try again later.")
MSG_TEAM_ONLY = mark("Only our team can do this.")
MSG_NOT_CHANGED = mark("I couldn't change this request. Please check the number.")
STATUS_LABELS = {
    "submitted": mark("Sent"),
    "acknowledged": mark("Confirmed"),
    "scheduled": mark("Appointment set"),
    "resolved": mark("Done"),
}

def _service(bot: commands.Bot) -> SuccessPodService:
    svc = getattr(bot, "success_pod", None)
    if not svc:
        raise RuntimeError("Success pod service not configured.")
    return svc
