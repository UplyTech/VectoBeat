const FALLBACK_DISCORD_CLIENT_ID = "1435859299028172901"
const FALLBACK_DISCORD_INVITE = "https://discord.com/developers/applications"
export const DISCORD_LOGIN_SCOPE_STRING = "identify guilds email"
export const DISCORD_BOT_SCOPE_STRING = `${DISCORD_LOGIN_SCOPE_STRING} bot applications.commands`

const appUrl =
  process.env.NEXT_PUBLIC_URL ||
  (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000")
const normalizedAppUrl = appUrl.replace(/\/$/, "")
const redirectUri = `${normalizedAppUrl}/api/auth/discord/callback`
export const DEFAULT_DISCORD_REDIRECT_URI = redirectUri

export const DISCORD_CLIENT_ID =
  process.env.NEXT_PUBLIC_DISCORD_CLIENT_ID || process.env.DISCORD_CLIENT_ID || FALLBACK_DISCORD_CLIENT_ID

const loginEntryPath = "/api/auth/discord/login"

/**
 * Adds the bot to a server and signs in on the way. It begins on our own address, so that the way back
 * can be told from a foreign one (lib/login-state.ts), and ends on /welcome.
 */
export const DISCORD_BOT_INVITE_URL = DISCORD_CLIENT_ID ? `${loginEntryPath}?invite=1` : FALLBACK_DISCORD_INVITE

export const buildDiscordLoginUrl = (customRedirectUri?: string) => {
  if (!DISCORD_CLIENT_ID) {
    return FALLBACK_DISCORD_INVITE
  }

  let targetRedirect = redirectUri
  let stateValue: string | null = null

  if (typeof customRedirectUri === "string" && customRedirectUri.trim().length) {
    const trimmed = customRedirectUri.trim()
    if (trimmed.includes("/api/auth/discord/callback")) {
      targetRedirect = trimmed.replace(/\/$/, "")
    } else {
      stateValue = trimmed
    }
  }

  const params = new URLSearchParams({ redirect_uri: targetRedirect })
  if (stateValue) {
    params.set("state", stateValue)
  }
  return `${loginEntryPath}?${params.toString()}`
}

export const BRANDING_CNAME_TARGET =
  process.env.NEXT_PUBLIC_BRANDING_CNAME_TARGET || process.env.BRANDING_CNAME_TARGET || "cname.vectobeat.uplytech.de"

/** The one public home of the project. Every link to the code uses it. */
export const GITHUB_REPO_URL = "https://github.com/UplyTech/VectoBeat"
export const DISCORD_SERVER_URL = "https://discord.gg/RkZWWHW9hk"
