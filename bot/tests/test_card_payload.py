"""What Discord gets when the bot sends a card."""

import io
from types import SimpleNamespace

import discord
import pytest
from discord.http import handle_message_parameters
from discord.webhook.async_ import interaction_message_response_params

from src.commands.help.common import MAX_PAGE
from src.configs.settings import CONFIG
from src.services.server_settings.defaults import BRAND_COLOR, accent_of
from src.utils.card_view import MAX_TEXT, CardView
from src.utils.cards import card, kept, plain
from src.utils.embeds import EmbedFactory, set_branding_resolver
from tests.cards_kit import CONTAINER, FILE, GALLERY, ROW, SECTION, TEXT, count, texts


class Buttons(CardView):
    def __init__(self):
        super().__init__(timeout=60)
        self.add_item(discord.ui.Button(label="Yes", custom_id="yes"))


# ------------------------------------------------------------------ what Discord gets
@pytest.mark.asyncio
async def test_the_payload_has_components_and_the_flag_and_nothing_else():
    view = card(EmbedFactory().primary("Saved", "All good"), Buttons())
    for payload in (handle_message_parameters(view=view, tts=False).payload, interaction_message_response_params(type=4, view=view).payload["data"]):
        assert discord.MessageFlags._from_value(payload["flags"]).components_v2
        assert "embeds" not in payload and "content" not in payload
        [box] = payload["components"]
        assert box["type"] == CONTAINER and box["components"][-1]["type"] == ROW
    assert view.is_dispatchable() and not view.is_finished(), "the button still works"


@pytest.mark.asyncio
async def test_an_embed_becomes_a_container_with_everything_on_it():
    embed = discord.Embed(title="Paper\nSatellites", url="https://a.test/song", description="Mono Fields", colour=0x112233)
    embed.set_thumbnail(url="https://a.test/small.png")
    embed.set_image(url="https://a.test/large.png")
    embed.add_field(name="Length", value="4:02", inline=True)
    embed.add_field(name="Up next", value="One\nTwo", inline=False)
    embed.set_footer(text="Page 1")
    [box] = card(embed).to_components()
    assert box["accent_color"] == 0x112233
    assert [part["type"] for part in box["components"]] == [SECTION, GALLERY, TEXT, TEXT]
    assert texts([box]) == ["### [Paper Satellites](https://a.test/song)\nMono Fields", "**Length:** 4:02\n\n**Up next**\nOne\nTwo", "-# Page 1"]


def test_the_logo_of_vectobeat_does_not_stand_on_every_message():
    said = "\n".join(texts(card(EmbedFactory().success("Saved")).to_components()))
    assert "### Saved" in said and CONFIG.theme.footer_text in said and str(CONFIG.theme.author_name) not in said


def test_a_sentence_stays_a_sentence():
    assert plain("One moment").to_components() == [{"type": TEXT, "content": "One moment"}]
    assert plain("").to_components()[0]["content"], "Discord refuses an empty text"


def test_nothing_is_longer_than_discord_allows():
    embed = discord.Embed(title="T" * 256, description="x" * 4096)
    embed.add_field(name="One", value="y" * 1024)
    embed.set_footer(text="z" * 300)
    long = discord.Embed(title="Fields")
    for number in range(25):
        long.add_field(name=f"Field {number}", value="y" * 1000)
    for view in (card(embed), card(long), plain("x" * 5000)):
        parts = view.to_components()
        assert sum(map(len, texts(parts))) <= MAX_TEXT and count(parts) <= 40
    assert MAX_PAGE < MAX_TEXT - 400


def test_a_file_can_be_seen():
    file = discord.File(io.BytesIO(b"{}"), filename="log.jsonl")
    [box] = card(discord.Embed(title="Export"), files=[file]).to_components()
    assert {"type": FILE, "file": {"url": "attachment://log.jsonl"}} in box["components"]


@pytest.mark.asyncio
async def test_without_buttons_the_text_stays():
    view = card(discord.Embed(title="Skip this song?"), Buttons())
    closed = view.closed().to_components()
    assert texts(closed) == texts(view.to_components()) and ROW not in [part["type"] for part in closed[0]["components"]]


@pytest.mark.asyncio
async def test_a_message_keeps_its_text_when_only_the_buttons_change():
    before = card(discord.Embed(title="Dark mode", description="Please"), Buttons()).to_components()
    message = SimpleNamespace(embeds=[], content="", components=[SimpleNamespace(to_dict=lambda part=part: part) for part in before])
    after = kept(message, Buttons()).to_components()
    assert texts(after) == ["### Dark mode\nPlease"]
    assert [part["type"] for part in after[0]["components"]].count(ROW) == 1


# ------------------------------------------------------------------ colours and white label
@pytest.fixture
def branding():
    def use(**values):
        set_branding_resolver(lambda _guild: values)
    yield use
    set_branding_resolver(None)


@pytest.mark.parametrize("off", ["false", "False", "0", "", False, None])
def test_white_label_is_only_on_when_it_is(branding, off):
    branding(white_label=off)
    assert EmbedFactory(1).primary("Title").footer.text == CONFIG.theme.footer_text
    branding(white_label="true")
    assert EmbedFactory(1).primary("Title").footer.text is None


def test_a_server_without_its_own_colour_gets_the_orange():
    assert int(BRAND_COLOR[1:], 16) == CONFIG.theme.color_primary
    assert accent_of({}) == accent_of({"brandingAccentColor": "#ff4d6d"}) == BRAND_COLOR
    assert accent_of({"brandingAccentColor": "#123456"}) == "#123456"
