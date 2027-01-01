"""Bot, looks and features."""

from typing import Dict, Optional, List

from pydantic import BaseModel


class BotIntents(BaseModel):
    """Discord gateway intent toggles."""

    members: bool = False
    message_content: bool = False
    # Only for rules that begin with a game. Needs the permission of Discord.
    presences: bool = False


class BotConfig(BaseModel):
    """Runtime behaviour toggles for the bot."""

    intents: BotIntents = BotIntents()
    sync_commands_on_start: bool = True
    shard_count: Optional[int] = None
    shard_ids: Optional[List[int]] = None


class ThemeConfig(BaseModel):
    """Branding information applied to embeds."""

    # The orange of VectoBeat, and the same colours for good, careful and wrong as in the Control Panel.
    color_primary: int = 0xFF8A1E
    color_success: int = 0x34D399
    color_warning: int = 0xFCD34D
    color_error: int = 0xDC2626
    footer_text: str = "VectoBeat"
    footer_icon_url: Optional[str] = None
    author_name: Optional[str] = "VectoDE"
    author_icon_url: Optional[str] = None
    thumbnail_url: Optional[str] = None


class SpotifyConfig(BaseModel):
    """Optional Spotify credentials for third-party plugins."""

    client_id: Optional[str] = None
    client_secret: Optional[str] = None


class LimitsConfig(BaseModel):
    """Guardrails for queue and search behaviour."""

    queue_max_length: int = 500
    search_timeout_ms: int = 8000


class FeaturesConfig(BaseModel):
    """Feature flags controlling optional functionality."""

    allow_loop: bool = True
    allow_shuffle: bool = True


class AutoplayConfig(BaseModel):
    """Autoplay tuning parameters."""

    discovery_limit: int = 10
    random_pick: bool = True


class CrossfadeConfig(BaseModel):
    """Crossfade and gapless playback tuning."""

    enabled: bool = False
    duration_ms: int = 2000
    fade_steps: int = 10
    floor_volume: float = 15.0


class BotListConfig(BaseModel):
    """Configuration for external bot list synchronisation."""

    discord_bot_list_token: Optional[str] = None


class CommunityConfig(BaseModel):
    """Our own Discord server: forum, ideas, evenings and roles (docs/community.md)."""

    guild_id: Optional[int] = None
    forum_channel_id: Optional[int] = None
    ideas_channel_id: Optional[int] = None
    events_channel_id: Optional[int] = None
    blog_channel_id: Optional[int] = None
    # Key of the website to the ID of the role, for example helper or songs-gold.
    roles: Dict[str, int] = {}


class SensitiveCommandConfig(BaseModel):
    """Allow-lists for staff-only slash commands."""

    success_pod_staff_ids: List[int] = []
    concierge_staff_ids: List[int] = []
    compliance_export_admin_ids: List[int] = []
