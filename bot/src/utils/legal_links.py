"""Links to the legal pages of the panel (review M10).

People who use the bot without a panel account must still find the privacy
policy (Art. 14 GDPR). /help and /botinfo show these links as buttons.
"""

from __future__ import annotations

from typing import List, Tuple

import discord

from src.utils.i18n import mark, t

WEBSITE_URL = "https://vectobeat.uplytech.de"
PRIVACY_URL = f"{WEBSITE_URL}/privacy"
IMPRINT_URL = f"{WEBSITE_URL}/imprint"
TERMS_URL = f"{WEBSITE_URL}/terms"

LEGAL_LINKS: List[Tuple[str, str]] = [
    (mark("Privacy policy"), PRIVACY_URL),
    (mark("Imprint"), IMPRINT_URL),
    (mark("Terms"), TERMS_URL),
]

def legal_footer(lang: str) -> str:
    """Return the line with the privacy policy for the end of an embed."""
    return f"{t('Privacy policy', lang)}: {PRIVACY_URL}"


def add_legal_buttons(view: discord.ui.View, lang: str, row: int | None = None) -> discord.ui.View:
    """Append link buttons to the legal pages to a view."""
    for label, url in LEGAL_LINKS:
        view.add_item(discord.ui.Button(style=discord.ButtonStyle.link, url=url, label=t(label, lang), row=row))
    return view
