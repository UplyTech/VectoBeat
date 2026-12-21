"""Links to the legal pages of the panel (review M10).

People who use the bot without a panel account must still find the privacy
policy (Art. 14 GDPR). /help and /botinfo show these links as buttons.
"""

from __future__ import annotations

from typing import List, Tuple

import discord

WEBSITE_URL = "https://vectobeat.uplytech.de"
PRIVACY_URL = f"{WEBSITE_URL}/privacy"
IMPRINT_URL = f"{WEBSITE_URL}/imprint"
TERMS_URL = f"{WEBSITE_URL}/terms"

LEGAL_LINKS: List[Tuple[str, str]] = [
    ("Datenschutz / Privacy", PRIVACY_URL),
    ("Impressum / Imprint", IMPRINT_URL),
    ("AGB / Terms", TERMS_URL),
]

LEGAL_FOOTER = f"Datenschutz / Privacy: {PRIVACY_URL}"


def add_legal_buttons(view: discord.ui.View) -> discord.ui.View:
    """Append link buttons to the legal pages to a view."""
    for label, url in LEGAL_LINKS:
        view.add_item(discord.ui.Button(style=discord.ButtonStyle.link, url=url, label=label))
    return view
