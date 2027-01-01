/** Addresses of linked accounts. */
import type { ComponentType } from "react"
import { SiDiscord, SiFaceit, SiGithub, SiGitlab, SiInstagram, SiSteam, SiTiktok, SiTwitch, SiX, SiYoutube } from "react-icons/si"
import { FaMicrosoft, FaSlack } from "react-icons/fa"
import type { LinkedAccount } from "../profile-utils"

export const providerMap: Record<
  string,
  {
    label: string
    icon: ComponentType<{ className?: string }>
    baseUrl?: (handle: string) => string
  }
> = {
  youtube: {
    label: "YouTube",
    icon: SiYoutube,
    baseUrl: (handle) => `https://youtube.com/${handle.replace(/^@/, "")}`,
  },
  instagram: {
    label: "Instagram",
    icon: SiInstagram,
    baseUrl: (handle) => `https://instagram.com/${handle.replace(/^@/, "")}`,
  },
  x: {
    label: "X",
    icon: SiX,
    baseUrl: (handle) => `https://x.com/${handle.replace(/^@/, "")}`,
  },
  tiktok: {
    label: "TikTok",
    icon: SiTiktok,
    baseUrl: (handle) => `https://www.tiktok.com/@${handle.replace(/^@/, "")}`,
  },
  twitch: {
    label: "Twitch",
    icon: SiTwitch,
    baseUrl: (handle) => `https://twitch.tv/${handle.replace(/^@/, "")}`,
  },
  faceit: {
    label: "FACEIT",
    icon: SiFaceit,
    baseUrl: (handle) => `https://www.faceit.com/en/players/${handle}`,
  },
  steam: {
    label: "Steam",
    icon: SiSteam,
    baseUrl: (handle) => `https://steamcommunity.com/id/${handle}`,
  },
  github: {
    label: "GitHub",
    icon: SiGithub,
    baseUrl: (handle) => `https://github.com/${handle}`,
  },
  gitlab: {
    label: "GitLab",
    icon: SiGitlab,
    baseUrl: (handle) => `https://gitlab.com/${handle}`,
  },
  slack: {
    label: "Slack",
    icon: FaSlack,
  },
  microsoft: {
    label: "Microsoft",
    icon: FaMicrosoft,
  },
  discord_alt: {
    label: "Discord",
    icon: SiDiscord,
  },
}

export const resolveAccountUrl = (account: LinkedAccount) => {
  const handle = (account.handle || "").trim()
  if (!handle) return null
  if (/^https?:\/\//i.test(handle)) {
    return handle
  }
  const config = providerMap[account.provider]
  if (config?.baseUrl) {
    return config.baseUrl(handle)
  }
  return null
}

/** Only http and https links from a profile become clickable. */
export const safeUrl = (value?: string | null) => {
  try {
    const url = new URL(value ?? "")
    return ["http:", "https:"].includes(url.protocol) ? url : null
  } catch {
    return null
  }
}
