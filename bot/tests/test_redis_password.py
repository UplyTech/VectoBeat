"""The bot must not start against Redis with an empty or default password."""

import os
import subprocess
import sys
from pathlib import Path

import pytest

from src.configs.sections.storage import RedisConfig
from src.configs.env_lavalink import require_redis_password

BOT_DIR = Path(__file__).resolve().parents[1]


@pytest.mark.parametrize("password", [None, "", "  ", "default_password"])
def test_insecure_redis_password_stops_the_bot(password):
    with pytest.raises(SystemExit) as excinfo:
        require_redis_password(RedisConfig(password=password))
    assert "REDIS_PASSWORD" in str(excinfo.value)


def test_real_redis_password_passes():
    require_redis_password(RedisConfig(password="a-real-secret"))


def test_config_yml_has_no_redis_password_fallback():
    content = (BOT_DIR / "config.yml").read_text(encoding="utf-8")
    assert "${REDIS_PASSWORD:" not in content
    assert "default_password" not in content.split("redis:", 1)[1].split("\n\n", 1)[0].replace("# No fallback", "")


def test_missing_redis_password_aborts_startup_with_a_clear_message():
    env = dict(os.environ)
    env.update({"DISCORD_TOKEN": "TEST_TOKEN", "LAVALINK_PASSWORD": "lavalink-test", "LAVALINK_NODES": "", "REDIS_PASSWORD": ""})
    result = subprocess.run(
        [sys.executable, "-c", "import src.configs.settings"],
        cwd=BOT_DIR,
        env=env,
        capture_output=True,
        text=True,
        timeout=60,
    )
    assert result.returncode != 0
    assert "Set REDIS_PASSWORD" in result.stderr
    assert "Traceback" not in result.stderr
