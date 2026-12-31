import { type NextRequest, NextResponse } from "next/server"
import { answer, CommunityError, slowDown } from "@/lib/community/core"
import { entriesOf, languagesOf, rewardOf, signUpToTranslate, stopTranslating } from "@/lib/community/translators"
import { getUserRole } from "@/lib/db"
import { requireUser } from "@/lib/route-guards"
import { isSameOriginRequest } from "@/lib/same-origin"

/** What a person has signed up for, and what their translations have brought them. */
export async function GET(request: NextRequest) {
  const guard = await requireUser(request)
  if (!guard.ok) return guard.response
  return answer(async () => {
    const [entries, languages, reward] = await Promise.all([entriesOf(guard.discordId), getUserRole(guard.discordId).then((role) => languagesOf(guard.discordId, role)), rewardOf(guard.discordId)])
    return { entries, languages, reward }
  })
}

/** Sign up as a translator, change the entry, or stop. */
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null)
  const guard = await requireUser(request, body?.discordId)
  if (!guard.ok) return guard.response
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "forbidden" }, { status: 403 })
  return answer(async () => {
    await slowDown(guard.discordId)
    if (body?.step === "sign-up") await signUpToTranslate({ id: guard.discordId, name: guard.user?.displayName || guard.user?.username || "" }, body)
    else if (body?.step === "stop") await stopTranslating(guard.discordId, body.language)
    else throw new CommunityError("unknown_step")
    return { entries: await entriesOf(guard.discordId) }
  })
}
