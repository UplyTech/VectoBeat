"""N4-4: LAVALINK_NODES is validated the same way by the bot and validate_env.py."""

import importlib.util
import json
import os
import subprocess
import sys
from pathlib import Path

import pytest

from src.configs.settings import parse_lavalink_nodes

BOT_DIR = Path(__file__).resolve().parents[1]
ROOT = BOT_DIR.parent

_spec = importlib.util.spec_from_file_location("validate_env", ROOT / "scripts" / "validate_env.py")
validate_env = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(validate_env)

NODE = {"name": "main", "host": "lavalink.test", "port": 2333, "password": "node-secret", "https": False}


@pytest.mark.parametrize("raw", ['[{"name":"main",}]', "not json", "[{'host': 'x'}]"])
def test_invalid_json_has_its_own_message(raw):
    with pytest.raises(SystemExit) as excinfo:
        parse_lavalink_nodes(raw)
    assert "LAVALINK_NODES is not valid JSON" in str(excinfo.value)


def test_json_that_is_not_a_list_is_refused():
    with pytest.raises(SystemExit) as excinfo:
        parse_lavalink_nodes('{"host": "x"}')
    assert "must be a JSON list" in str(excinfo.value)


def test_bot_startup_reports_invalid_nodes_json():
    env = dict(os.environ)
    env.update({"DISCORD_TOKEN": "TEST_TOKEN", "LAVALINK_PASSWORD": "lavalink-test", "LAVALINK_NODES": "[{oops"})
    result = subprocess.run(
        [sys.executable, "-c", "import src.configs.settings"],
        cwd=BOT_DIR, env=env, capture_output=True, text=True, timeout=60,
    )
    assert result.returncode != 0
    assert "LAVALINK_NODES is not valid JSON" in result.stderr
    assert "Lavalink password" not in result.stderr
    assert "Traceback" not in result.stderr


def test_validate_env_accepts_nodes_with_their_own_passwords():
    missing, insecure, errors = validate_env.check_lavalink({"LAVALINK_NODES": json.dumps([NODE]), "LAVALINK_PASSWORD": ""})
    assert (missing, insecure, errors) == ([], [], [])


def test_validate_env_uses_lavalink_password_for_nodes_without_one():
    node = {k: v for k, v in NODE.items() if k != "password"}
    assert validate_env.check_lavalink({"LAVALINK_NODES": json.dumps([node]), "LAVALINK_PASSWORD": "shared"}) == ([], [], [])
    missing, _, _ = validate_env.check_lavalink({"LAVALINK_NODES": json.dumps([node]), "LAVALINK_PASSWORD": ""})
    assert missing == ["LAVALINK_NODES[main].password"]


@pytest.mark.parametrize("password", ["default_password", "youshallnotpass"])
def test_validate_env_flags_default_node_passwords(password):
    _, insecure, _ = validate_env.check_lavalink({"LAVALINK_NODES": json.dumps([{**NODE, "password": password}])})
    assert insecure == ["LAVALINK_NODES[main].password"]


def test_validate_env_reports_invalid_nodes_json_separately():
    missing, insecure, errors = validate_env.check_lavalink({"LAVALINK_NODES": "[{oops"})
    assert missing == [] and insecure == []
    assert errors and "not valid JSON" in errors[0]


def test_validate_env_without_nodes_needs_host_port_and_password():
    missing, _, _ = validate_env.check_lavalink({"LAVALINK_HOST": "h", "LAVALINK_PORT": "2333"})
    assert missing == ["LAVALINK_PASSWORD"]


def test_env_example_lavalink_setup_passes_validate_env():
    env = validate_env.parse_env_file(ROOT / ".env.example")
    missing, insecure, errors = validate_env.check_lavalink(env)
    assert (missing, insecure, errors) == ([], [], [])


def test_validate_env_refuses_short_main_keys_without_showing_them():
    errors = validate_env.check_main_keys({"DATA_ENCRYPTION_KEY": "zu-kurz", "TWO_FACTOR_ENCRYPTION_KEY": "x" * 32})
    assert len(errors) == 1 and errors[0].startswith("DATA_ENCRYPTION_KEY") and "zu-kurz" not in errors[0]
    assert validate_env.check_main_keys({"DATA_ENCRYPTION_KEY": "x" * 32, "TWO_FACTOR_ENCRYPTION_KEY": ""}) == []
