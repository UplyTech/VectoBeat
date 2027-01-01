"""The music servers from ``LAVALINK_*``, and the passwords without which the bot does not start."""

import json
import os
from typing import Dict, List

from src.configs.schema import AppConfig
from src.configs.sections.services import LavalinkConfig
from src.configs.sections.storage import RedisConfig

# Empty, the old config.yml fallback, or the Lavalink stock default.
_INSECURE_LAVALINK_PASSWORDS = {"", "default_password", "youshallnotpass"}
# Redis holds the playlists of the servers and is often shared, so it is never used without a password.
_INSECURE_REDIS_PASSWORDS = {"", "default_password"}


def parse_lavalink_nodes(raw_value: str) -> List:
    """Parse LAVALINK_NODES; stop with its own message when it is not a JSON list.

    Silently ignoring a typo here used to drop every configured node and fall
    back to LAVALINK_HOST, which then failed with a misleading password error.
    """
    try:
        parsed_value = json.loads(raw_value)
    except json.JSONDecodeError as exc:
        raise SystemExit(
            f"VectoBeat: LAVALINK_NODES is not valid JSON ({exc.msg}, line {exc.lineno} column {exc.colno})."
            ' Expected a list like [{"name":"main","host":"...","port":2333,"password":"...","https":false}].'
        ) from None
    if not isinstance(parsed_value, list):
        raise SystemExit("VectoBeat: LAVALINK_NODES must be a JSON list of node objects.")
    return parsed_value


def _node(raw: Dict, default: LavalinkConfig, name: str) -> LavalinkConfig:
    return LavalinkConfig(
        host=raw.get("host", default.host),
        port=int(raw.get("port", default.port)),
        password=raw.get("password", default.password),
        https=bool(raw.get("https", default.https)),
        name=raw.get("name") or name,
        region=raw.get("region", default.region),
    )


def apply_lavalink(config: AppConfig) -> None:
    """One server from single variables, or several from ``LAVALINK_NODES``. Each name counts once."""
    single = {name: os.getenv(f"LAVALINK_{name.upper()}") for name in ("host", "port", "password", "https", "name", "region")}
    values = {name: value for name, value in single.items() if value}
    if values:
        https = {"https": values["https"].lower() == "true"} if "https" in values else {}
        config.lavalink = LavalinkConfig(**{**config.lavalink.model_dump(), **values, **https})

    several = os.getenv("LAVALINK_NODES")
    if several and several.strip():
        raw_nodes = enumerate(parse_lavalink_nodes(several), 1)
        nodes = [_node(raw, config.lavalink, f"node{place}") for place, raw in raw_nodes if isinstance(raw, dict)]
        config.lavalink_nodes = nodes or config.lavalink_nodes

    by_name: Dict[str, LavalinkConfig] = {}
    for node in config.lavalink_nodes or [config.lavalink]:
        by_name.setdefault(node.name, node)
    config.lavalink_nodes = list(by_name.values())
    config.lavalink = config.lavalink_nodes[0]


def require_lavalink_passwords(nodes: List[LavalinkConfig]) -> None:
    """Stop the bot when a Lavalink node has no real password.

    The password comes from ``LAVALINK_PASSWORD`` or, per node, from
    ``LAVALINK_NODES``. There is deliberately no built-in fallback.
    """
    missing = [node.name for node in nodes if (node.password or "").strip() in _INSECURE_LAVALINK_PASSWORDS]
    if missing:
        raise SystemExit(
            "VectoBeat: no Lavalink password for node(s) "
            + ", ".join(missing)
            + ". Set LAVALINK_PASSWORD, or a password per node in LAVALINK_NODES (Control Panel, Settings, Music)."
            " The bot does not start with an empty or default password."
        )


def require_redis_password(config: RedisConfig) -> None:
    """Stop the bot when Redis has no real password (same rule as Lavalink)."""
    if (config.password or "").strip() in _INSECURE_REDIS_PASSWORDS:
        raise SystemExit(
            "VectoBeat: no Redis password. Set REDIS_PASSWORD."
            " The bot does not start with an empty or default password."
        )
