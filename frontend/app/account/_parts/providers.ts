/** Services that can be linked. */
import { SiDiscord, SiFaceit, SiGithub, SiGitlab, SiInstagram, SiSteam, SiTiktok, SiTwitch, SiX, SiYoutube } from "react-icons/si"
import { FaMicrosoft, FaSlack } from "react-icons/fa"
import type { LinkedProviderDefinition } from "./types"

export const buildGuildManageHref = (guildId?: string | null) => {
  if (typeof guildId !== "string" || !guildId.trim()) {
    return "/control-panel"
  }
  return `/control-panel?guild=${encodeURIComponent(guildId)}`
}

export const LINKED_ACCOUNT_PROVIDERS: LinkedProviderDefinition[] = [
  {
    value: "youtube",
    label: "YouTube channel",
    icon: SiYoutube,
    placeholder: "youtube.com/@vectobeat",
    helper: "Paste the channel URL or handle that should appear on your profile.",
    urlBased: true,
  },
  {
    value: "instagram",
    label: "Instagram",
    icon: SiInstagram,
    placeholder: "instagram.com/your-handle",
    urlBased: true,
  },
  {
    value: "x",
    label: "X (Twitter)",
    icon: SiX,
    placeholder: "x.com/your-handle",
    urlBased: true,
  },
  {
    value: "tiktok",
    label: "TikTok",
    icon: SiTiktok,
    placeholder: "tiktok.com/@your-handle",
    urlBased: true,
  },
  {
    value: "twitch",
    label: "Twitch",
    icon: SiTwitch,
    placeholder: "twitch.tv/channel",
    urlBased: true,
  },
  {
    value: "faceit",
    label: "FACEIT",
    icon: SiFaceit,
    placeholder: "faceit.com/en/players/handle",
    urlBased: true,
  },
  {
    value: "steam",
    label: "Steam",
    icon: SiSteam,
    placeholder: "steamcommunity.com/id/handle",
    urlBased: true,
  },
  {
    value: "github",
    label: "GitHub",
    icon: SiGithub,
    placeholder: "github.com/username",
    urlBased: true,
  },
  {
    value: "gitlab",
    label: "GitLab",
    icon: SiGitlab,
    placeholder: "gitlab.com/username",
    urlBased: true,
  },
  {
    value: "slack",
    label: "Slack workspace",
    icon: FaSlack,
    placeholder: "workspace.slack.com",
    helper: "Use the workspace URL so we can deep-link teammates directly.",
    urlBased: true,
  },
  {
    value: "microsoft",
    label: "Microsoft (Teams/Azure)",
    icon: FaMicrosoft,
    placeholder: "tenant.onmicrosoft.com",
    urlBased: true,
  },
  {
    value: "discord_alt",
    label: "Secondary Discord ID",
    icon: SiDiscord,
    placeholder: "Discord user ID (snowflake)",
    helper: "Perfect for co-admins who help manage billing or automation.",
    urlBased: false,
  },
]

export const DEFAULT_LINKED_PROVIDER = LINKED_ACCOUNT_PROVIDERS[0]?.value ?? "discord_alt"

export const formatProviderLabel = (value: string) =>
  value
    .split(/[_-]/)
    .filter(Boolean)
    .map((chunk) => chunk.charAt(0).toUpperCase() + chunk.slice(1))
    .join(" ")
