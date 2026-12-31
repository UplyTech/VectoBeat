import { type NextRequest, NextResponse } from "next/server"
import { answer, slowDown } from "@/lib/community/core"
import { createThread, setThreadStatus } from "@/lib/community/forum"
import { forumThreads, forumTopics } from "@/lib/community/forum-pages"
import { requireTeam, requireUser } from "@/lib/route-guards"

export async function GET(request: NextRequest) {
  const given = request.nextUrl.searchParams
  return answer(async () => ({
    categories: await forumTopics(),
    threads: await forumThreads({ slug: given.get("category") ?? undefined, page: Number(given.get("page")) || 1 }),
  }))
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null)
  const guard = await requireUser(request, body?.discordId)
  if (!guard.ok) return guard.response
  return answer(async () => {
    await slowDown(guard.discordId)
    return createThread({ id: guard.discordId, name: guard.user?.displayName || guard.user?.username }, body)
  })
}

export async function PATCH(request: NextRequest) {
  const body = await request.json().catch(() => null)
  const guard = await requireTeam(request, "forum", "change", body?.discordId)
  if (!guard.ok) return guard.response
  if (!body?.threadId) return NextResponse.json({ error: "threadId required" }, { status: 400 })
  return answer(() => setThreadStatus(body.threadId, body.status))
}
