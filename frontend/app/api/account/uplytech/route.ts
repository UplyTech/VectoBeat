import { type NextRequest, NextResponse } from "next/server"
import { answer, CommunityError } from "@/lib/community/core"
import { requireUser } from "@/lib/route-guards"
import { isJsonRequest, isSameOriginRequest } from "@/lib/same-origin"
import { connectAccount, disconnectAccount, linkState } from "@/lib/uplytech/account"

/** The own UplyTech account: connected or not, connect, disconnect. */
export async function GET(request: NextRequest) {
  const guard = await requireUser(request)
  if (!guard.ok) return guard.response
  return answer(() => linkState(guard.discordId))
}

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request) || !isJsonRequest(request)) return NextResponse.json({ error: "cross_origin_forbidden" }, { status: 403 })
  const input = await request.json().catch(() => ({}))
  const guard = await requireUser(request, input?.discordId)
  if (!guard.ok) return guard.response
  return answer(async () => {
    if (input.step === "connect") await connectAccount(guard.discordId)
    else if (input.step === "disconnect") await disconnectAccount(guard.discordId)
    else throw new CommunityError("unknown_step")
    return linkState(guard.discordId)
  })
}
