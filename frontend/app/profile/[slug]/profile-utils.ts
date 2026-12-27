import { profileAvatarPath } from "@/lib/avatar-proxy"

export type LinkedAccount = { id: string; provider: string; handle: string }

const site = (process.env.NEXT_PUBLIC_URL || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000")).replace(/\/$/, "")

export const buildProfilePageUrl = (handle: string) => `${site}/profile/${handle}`

/** Avatar served by our own server (review H4), never the Discord CDN URL. */
export const buildProfileAvatarUrl = (handle: string) => `${site}${profileAvatarPath(handle)}`

export const buildProfileSeoDescription = (profile: { displayName: string; handle: string; headline?: string | null }) =>
  [`${profile.displayName} (@${profile.handle}) on VectoBeat.`, profile.headline?.trim()].filter(Boolean).join(" ")
