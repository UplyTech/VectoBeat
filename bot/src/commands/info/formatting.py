"""Turns numbers and dates into readable text."""

from __future__ import annotations

import datetime
from typing import Any, Optional

import discord

from src.configs.settings import VERSION
from src.utils.i18n import t
from src.utils.part import Part


class Formatting(Part):
    """Turns numbers and dates into readable text."""

    # ------------------------------------------------------------------ helpers
    @staticmethod
    def _format_duration(seconds: float) -> str:
        """Convert seconds into a human friendly ``Xd Xh Xm Xs`` string."""
        seconds = int(seconds)
        days, rem = divmod(seconds, 86400)
        hours, rem = divmod(rem, 3600)
        minutes, secs = divmod(rem, 60)
        fragments = []
        if days:
            fragments.append(f"{days}d")
        if days or hours:
            fragments.append(f"{hours}h")
        fragments.append(f"{minutes}m")
        fragments.append(f"{secs}s")
        return " ".join(fragments)

    @staticmethod
    def _format_number(value: int) -> str:
        """Return a formatted integer with thin-space group separators."""
        return f"{value:,}".replace(",", "\u2009")  # thin space separators

    @staticmethod
    def _format_bytes(num: Optional[int]) -> str:
        """Format a byte value into a human readable string."""
        if num is None:
            return "–"
        num_f = float(num)
        step_unit = 1024
        for unit in ["B", "KB", "MB", "GB", "TB"]:
            if num_f < step_unit:
                return f"{num_f:.1f} {unit}"
            num_f /= step_unit
        return f"{num_f:.1f} PB"

    @staticmethod
    def _format_datetime(dt: Optional[datetime.datetime]) -> str:
        """Format a datetime value using Discord relative timestamps."""
        if not dt:
            return "–"
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=datetime.timezone.utc)
        return f"{discord.utils.format_dt(dt, style='F')} ({discord.utils.format_dt(dt, style='R')})"

    @staticmethod
    def _label(labels: dict[str, str], value: Any, lang: str) -> str:
        """Translate a level that Discord reports, such as ``guild.verification_level``."""
        name = getattr(value, "name", None)
        return t(labels[name], lang) if name in labels else "–"

    @staticmethod
    def _bool_icon(value: bool) -> str:
        """Return a checkmark or cross emoji for boolean values."""
        return "✅" if value else "❌"

    @staticmethod
    def _format_owner(app_info: discord.AppInfo, lang: str) -> str:
        """Return a human-friendly owner/team label for the application."""
        team = getattr(app_info, "team", None)
        if team:
            team_name = getattr(team, "name", None) or f"Team {team.id}"
            owner_member = next(
                (member for member in getattr(team, "members", []) if getattr(member, "id", None) == getattr(team, "owner_id", None)),
                None,
            )
            owner_user = getattr(owner_member, "user", None) if owner_member else None
            owner_display = (
                getattr(owner_user, "global_name", None)
                or getattr(owner_user, "display_name", None)
                or getattr(owner_user, "name", None)
                or getattr(owner_member, "name", None)
            )
            return f"{team_name} ({owner_display})" if owner_display else team_name

        owner = getattr(app_info, "owner", None)
        if owner:
            return getattr(owner, "global_name", None) or getattr(owner, "display_name", None) or getattr(owner, "name", None) or str(owner)
        return t("Unknown", lang)

    def _footer(self) -> str:
        return f"VectoBeat v{VERSION} | {self.bot.user.name if self.bot.user else 'Bot'}"

    @staticmethod
    def _delay_text(best: float, average: float, p95: float, lang: str) -> str:
        return t(
            "Fastest {best} ms • average {average} ms • 95% are below {p95} ms",
            lang,
            best=f"{best:.1f}",
            average=f"{average:.1f}",
            p95=f"{p95:.1f}",
        )
