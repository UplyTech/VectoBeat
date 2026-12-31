import { type NextRequest } from "next/server"
import { answer, slowDown } from "@/lib/community/core"
import { createPost, deletePost, markSolution } from "@/lib/community/forum"
import { requireUser } from "@/lib/route-guards"

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null)
  const guard = await requireUser(request, body?.discordId)
  if (!guard.ok) return guard.response
  return answer(async () => {
    await slowDown(guard.discordId)
    return createPost({ id: guard.discordId, name: guard.user?.displayName || guard.user?.username }, body)
  })
}

/** Marks the best answer, or takes the mark away without a postId. */
export async function PATCH(request: NextRequest) {
  const body = await request.json().catch(() => null)
  const guard = await requireUser(request, body?.discordId)
  if (!guard.ok) return guard.response
  return answer(() => markSolution(guard.discordId, body))
}

export async function DELETE(request: NextRequest) {
  const body = await request.json().catch(() => null)
  const guard = await requireUser(request, body?.discordId)
  if (!guard.ok) return guard.response
  return answer(() => deletePost(guard.discordId, body?.postId))
}
