import type { NextRequest } from "next/server"
import { getBotGuildPresence } from "@/lib/bot-status"
import { answer, CommunityError, slowDown } from "@/lib/community/core"
import { deleteReview, listPublishedReviews, parseReview, saveReview } from "@/lib/reviews"
import { requireUser } from "@/lib/route-guards"

export async function GET() {
  return answer(async () => ({ reviews: await listPublishedReviews() }))
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null)
  const guard = await requireUser(request, body?.discordId)
  if (!guard.ok) return guard.response
  return answer(async () => {
    await slowDown(guard.discordId)
    const input = parseReview(body)
    if (!input) throw new CommunityError("invalid_review")
    const withBot = await getBotGuildPresence()
    await saveReview(guard.discordId, input, Boolean(guard.user?.guilds?.some((guild) => withBot.has(guild.id))))
  })
}

export async function DELETE(request: NextRequest) {
  const body = await request.json().catch(() => null)
  const guard = await requireUser(request, body?.discordId)
  if (!guard.ok) return guard.response
  return answer(() => deleteReview(guard.discordId))
}
