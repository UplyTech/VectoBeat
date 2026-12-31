import type { NextRequest } from "next/server"
import { KeyRefused, lastfmSession } from "@/lib/connections/services"
import { arrive, comeBack, refuse } from "@/lib/connections/sign-in"
import { savePerson } from "@/lib/connections/store"
import { requireUser } from "@/lib/route-guards"
import { logError } from "@/lib/utils/error-handling"

const PAGE = "/account?tab=linked"

export async function GET(request: NextRequest) {
  const note = comeBack(request)
  if (!note) return refuse()
  const token = request.nextUrl.searchParams.get("token") ?? ""
  if (!/^[\w-]{10,100}$/.test(token)) return arrive(PAGE, "cancelled")
  const guard = await requireUser(request, note.discordId)
  if (!guard.ok) return arrive(PAGE, "failed")
  try {
    const { username, key } = await lastfmSession(token)
    await savePerson(guard.discordId, "lastfm", username, key)
    return arrive(PAGE, "lastfm")
  } catch (error) {
    if (!(error instanceof KeyRefused)) logError("[VectoBeat] Last.fm was not connected:", error)
    return arrive(PAGE, "failed")
  }
}
