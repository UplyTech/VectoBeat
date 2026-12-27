import { type NextRequest } from "next/server"
import { answer, slowDown } from "@/lib/community/core"
import { decide, deleteIdea, suggest, vote } from "@/lib/community/ideas"
import { requireTeam, requireUser } from "@/lib/route-guards"

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null)
  const guard = await requireUser(request, body?.discordId)
  if (!guard.ok) return guard.response
  return answer(async () => {
    await slowDown(guard.discordId)
    return suggest({ id: guard.discordId, name: guard.user?.displayName || guard.user?.username }, body)
  })
}

export async function PUT(request: NextRequest) {
  const body = await request.json().catch(() => null)
  const guard = await requireUser(request, body?.discordId)
  if (!guard.ok) return guard.response
  return answer(async () => {
    await slowDown(guard.discordId)
    return vote(guard.discordId, body?.ideaId, body?.on === true)
  })
}

/** State and reason, only for the team. */
export async function PATCH(request: NextRequest) {
  const body = await request.json().catch(() => null)
  const guard = await requireTeam(request, "forum", "change", body?.discordId)
  if (!guard.ok) return guard.response
  return answer(() => decide(body?.ideaId, body?.status, body?.reason))
}

export async function DELETE(request: NextRequest) {
  const body = await request.json().catch(() => null)
  const guard = await requireUser(request, body?.discordId)
  if (!guard.ok) return guard.response
  return answer(() => deleteIdea(guard.discordId, body?.ideaId))
}
