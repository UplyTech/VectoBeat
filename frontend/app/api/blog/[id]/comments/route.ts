import type { NextRequest } from "next/server"
import { addComment, deleteComment, listComments } from "@/lib/community/comments"
import { answer, slowDown } from "@/lib/community/core"
import { recordBotActivityEvent } from "@/lib/db"
import { requireUser } from "@/lib/route-guards"

type Context = { params: Promise<{ id: string }> }

export async function GET(_request: NextRequest, { params }: Context) {
  const { id } = await params
  return answer(async () => ({ comments: await listComments(id, null) }))
}

export async function POST(request: NextRequest, { params }: Context) {
  const { id } = await params
  const body = await request.json().catch(() => null)
  const guard = await requireUser(request, body?.discordId)
  if (!guard.ok) return guard.response
  return answer(async () => {
    await slowDown(guard.discordId)
    const result = await addComment(id, { id: guard.discordId, name: guard.user?.displayName || guard.user?.username || "" }, body?.message)
    await recordBotActivityEvent({ type: "blog.comment", name: id, guildId: null, success: true, metadata: { discordId: guard.discordId } })
    return result
  })
}

/** Everybody can take back what they wrote. */
export async function DELETE(request: NextRequest) {
  const body = await request.json().catch(() => null)
  const guard = await requireUser(request, body?.discordId)
  if (!guard.ok) return guard.response
  return answer(() => deleteComment(body?.commentId, guard.discordId))
}
