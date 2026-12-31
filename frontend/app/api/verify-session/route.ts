import { NextResponse, type NextRequest } from "next/server"
import { cookies } from "next/headers"
import { extractBearerToken } from "@/lib/auth"
import { verifyRequestForUser } from "@/lib/auth"
import { hashSessionToken } from "@/lib/session"
import { getUserSubscriptions, getUserRole, getUserSecurity, getSessionByHash, type SubscriptionSummary } from "@/lib/db"
import { normalizeTierId } from "@/lib/memberships"
import { getKnownBotGuilds } from "@/lib/bot-status"

const resolveDiscordId = async (request: NextRequest) => {
  const cookieStore = await cookies()
  const cookieId =
    cookieStore.get("discord_user_id")?.value ||
    cookieStore.get("discord_id")?.value ||
    cookieStore.get("discordId")?.value
  const queryId = request.nextUrl.searchParams.get("discordId")
  if (cookieId || queryId) {
    return cookieId || queryId
  }

  const token = extractBearerToken(request)
  if (token) {
    const sessionHash = hashSessionToken(token)
    return await getSessionByHash(sessionHash)
  }

  return null
}

export async function GET(request: NextRequest) {
  const discordId = await resolveDiscordId(request)
  if (!discordId) {
    return NextResponse.json({ authenticated: false })
  }

  const verification = await verifyRequestForUser(request, discordId, {}, { allowTwoFactorPending: true, guildsNotOlderThan: 30_000 })
  if (!verification.valid) {
    return NextResponse.json({ authenticated: false })
  }
  // Logged in with Discord, but the 2FA challenge is still open: not
  // authenticated yet and no account data; the browser goes to /two-factor.
  if (verification.twoFactorPending) {
    const pendingUser = verification.user as { username?: string | null } | null
    return NextResponse.json({
      authenticated: false,
      requiresTwoFactor: true,
      id: discordId,
      username: pendingUser?.username || null,
    })
  }

  const guilds = await resolveGuilds(verification)
  const subscriptions = await getUserSubscriptions(discordId)
  const tiers = subscriptions.map((sub: SubscriptionSummary) => normalizeTierId(sub.tier))
  const role = await getUserRole(discordId)
  // Display flag only; the 2FA check itself happened above. Unknown on a read error.
  const security = await getUserSecurity(discordId).catch(() => null)
  const user = verification.user || null
  const username = (user as any)?.username || (user as any)?.displayName || discordId
  const displayName = (user as any)?.displayName || (user as any)?.username || username
  const email = (user as any)?.email || (user as any)?.contact?.email || null
  const avatarUrl = (user as any)?.avatarUrl || null
  const createdAt = (user as any)?.createdAt || (user as any)?.lastSeen || null
  return NextResponse.json({
    authenticated: true,
    id: discordId,
    discordId,
    username,
    displayName,
    email,
    avatarUrl,
    createdAt,
    role,
    guilds,
    user,
    subscriptions,
    tiers,
    // The server already checked the challenge for this session.
    requiresTwoFactor: false,
    twoFactorEnabled: security ? security.twoFactorEnabled : null,
  })
}

type ResolvedGuild = { id: string; name: string; hasBot?: boolean; isAdmin?: boolean }

/** The servers of the profile, and where the bot is now. Without an answer of the bot, what was known last counts. */
const resolveGuilds = async (verification: Awaited<ReturnType<typeof verifyRequestForUser>>): Promise<ResolvedGuild[]> => {
  const botGuilds = await getKnownBotGuilds()
  return (verification.user?.guilds ?? []).map((guild) => ({ ...guild, hasBot: botGuilds ? botGuilds.has(guild.id) : Boolean(guild.hasBot) }))
}
