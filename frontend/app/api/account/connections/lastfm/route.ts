import { type NextRequest, NextResponse } from "next/server"
import { lastfmReady, lastfmSignInUrl } from "@/lib/connections/services"
import { callbackUrl, leave } from "@/lib/connections/sign-in"
import { requireUser } from "@/lib/route-guards"

/** On to Last.fm, where the person allows it. */
export async function GET(request: NextRequest) {
  const guard = await requireUser(request)
  if (!guard.ok) return guard.response
  if (!lastfmReady()) return NextResponse.json({ error: "not_configured" }, { status: 404 })
  return leave((state) => lastfmSignInUrl(`${callbackUrl("/api/account/connections/lastfm/callback")}?state=${state}`), { discordId: guard.discordId })
}
