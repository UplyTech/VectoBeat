"""Translations that the team accepted on the website lie over the language files."""

from __future__ import annotations

import asyncio
from types import SimpleNamespace

import pytest

from src.services.translation_service import TranslationService
from src.utils import i18n


@pytest.fixture(autouse=True)
def _files_again():
    yield
    i18n.lay_over({})


def test_accepted_text_wins_and_can_be_taken_back(monkeypatch):
    monkeypatch.setattr(i18n, "_catalogues", {"de": {"Skip": "Weiter", "{count} songs": "{count} Lieder"}})
    i18n.lay_over({"de": {"Skip": "Überspringen", "{count} songs": "{count} Titel"}, "fr": {"Skip": "Suivant"}})
    assert i18n.t("Skip", "de") == "Überspringen"
    assert i18n.t("{count} songs", "de", count=3) == "3 Titel"
    assert "fr" not in i18n.languages(), "a few sentences do not make a language"
    i18n.lay_over({})
    assert i18n.t("Skip", "de") == "Weiter"


def test_wrong_placeholders_never_reach_a_message(monkeypatch):
    monkeypatch.setattr(i18n, "_catalogues", {"de": {"{count} songs": "{count} Lieder"}})
    i18n.lay_over({"de": {"{count} songs": "{count.__class__} Lieder", "Skip": 7}})
    assert i18n.t("{count} songs", "de", count=3) == "3 Lieder"


def test_service_asks_the_website_and_keeps_what_it_has(monkeypatch):
    monkeypatch.setattr(i18n, "_catalogues", {"de": {"Skip": "Weiter"}})
    answers = [{"languages": {"de": {"Skip": "Überspringen"}}}, None]

    async def ask(action):
        assert action == "translations"
        return answers.pop(0)

    service = TranslationService(SimpleNamespace(community=SimpleNamespace(ask=ask)))
    asyncio.run(service.refresh())
    assert i18n.t("Skip", "de") == "Überspringen"
    asyncio.run(service.refresh())
    assert i18n.t("Skip", "de") == "Überspringen", "a website that is away changes nothing"
