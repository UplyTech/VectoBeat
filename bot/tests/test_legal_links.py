"""Review M10: /help and /botinfo link to the privacy policy."""

from pathlib import Path

import discord

from src.utils.legal_links import LEGAL_FOOTER, PRIVACY_URL, add_legal_buttons

SRC = Path(__file__).resolve().parents[1] / "src" / "commands"


def test_legal_buttons_point_to_privacy_imprint_terms():
    view = add_legal_buttons(discord.ui.View())
    urls = [item.url for item in view.children]
    assert PRIVACY_URL == "https://vectobeat.uplytech.de/privacy"
    assert urls == [
        "https://vectobeat.uplytech.de/privacy",
        "https://vectobeat.uplytech.de/imprint",
        "https://vectobeat.uplytech.de/terms",
    ]
    assert PRIVACY_URL in LEGAL_FOOTER


def test_help_and_botinfo_use_the_legal_links():
    help_src = (SRC / "help_commands.py").read_text(encoding="utf-8")
    info_src = (SRC / "info_commands.py").read_text(encoding="utf-8")
    assert "add_legal_buttons(self)" in help_src and "LEGAL_FOOTER" in help_src
    assert "add_legal_buttons(view)" in info_src
