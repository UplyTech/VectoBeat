"""The bot must not start against Lavalink with an empty or default password."""

import json
import os
import subprocess
import sys
from pathlib import Path

import pytest

from src.configs.sections.services import LavalinkConfig
from src.configs.env_lavalink import require_lavalink_passwords

BOT_DIR = Path(__file__).resolve().parents[1]


def _load_settings(**env_overrides: str) -> subprocess.CompletedProcess:
    """Import the settings module in a fresh interpreter with the given env."""
    env = dict(os.environ)
    env.update({"DISCORD_TOKEN": "TEST_TOKEN", "LAVALINK_HOST": "localhost", "LAVALINK_PORT": "2333"})
    env.update(env_overrides)
    return subprocess.run(
        [sys.executable, "-c", "import src.configs.settings"],
        cwd=BOT_DIR,
        env=env,
        capture_output=True,
        text=True,
        timeout=60,
    )


@pytest.mark.parametrize("password", ["", "   ", "default_password", "youshallnotpass"])
def test_insecure_password_stops_the_bot(password):
    with pytest.raises(SystemExit) as excinfo:
        require_lavalink_passwords([LavalinkConfig(name="main", password=password)])
    assert "LAVALINK_PASSWORD" in str(excinfo.value)
    assert "main" in str(excinfo.value)


def test_real_password_passes():
    require_lavalink_passwords([LavalinkConfig(name="main", password="a-real-secret")])


def test_config_yml_has_no_password_fallback():
    content = (BOT_DIR / "config.yml").read_text(encoding="utf-8")
    assert "${LAVALINK_PASSWORD:" not in content


def test_missing_lavalink_password_aborts_startup_with_a_clear_message():
    # Set but empty: python-dotenv does not override variables that exist.
    result = _load_settings(LAVALINK_PASSWORD="", LAVALINK_NODES="")
    assert result.returncode != 0
    assert "Set LAVALINK_PASSWORD" in result.stderr
    assert "Traceback" not in result.stderr


def test_per_node_passwords_from_lavalink_nodes_are_enough():
    nodes = [{"name": "n1", "host": "lavalink.test", "port": 2333, "password": "node-secret", "https": False}]
    result = _load_settings(LAVALINK_PASSWORD="", LAVALINK_NODES=json.dumps(nodes))
    assert result.returncode == 0, result.stderr[-500:]
