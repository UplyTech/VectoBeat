"""Configuration of the bot: ``config.yml``, then the Control Panel, then the environment.

Everything else imports ``CONFIG`` from here. Which variable replaces which value stands in
``env_overrides.py``.
"""

import os

from src.configs import managed
from src.configs.env_lavalink import apply_lavalink, require_lavalink_passwords, require_redis_password
from src.configs.env_overrides import apply_overrides
from src.configs.env_special import apply_special, extra_bot_tokens
from src.configs.loading import load_env_files, load_yaml, read_version
from src.configs.schema import AppConfig

load_env_files()
# From here on the values of the Control Panel are in the environment, see managed.py.
managed.load_for_bot()

CONFIG = AppConfig(**load_yaml(os.getenv("CONFIG_PATH", "config.yml")))
VERSION = read_version()
EXTRA_BOT_TOKENS = extra_bot_tokens()

apply_lavalink(CONFIG)
require_lavalink_passwords(CONFIG.lavalink_nodes)
apply_overrides(CONFIG)
require_redis_password(CONFIG.redis)
apply_special(CONFIG)

_discord_token = os.getenv("DISCORD_TOKEN")
if not _discord_token:
    raise RuntimeError("DISCORD_TOKEN is missing. Enter it in the Control Panel under Settings, Discord")
DISCORD_TOKEN: str = _discord_token
