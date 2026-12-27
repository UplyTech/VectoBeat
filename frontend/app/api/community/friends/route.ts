import { type NextRequest } from "next/server"
import { answer, slowDown } from "@/lib/community/core"
import { befriend, listFriends, unfriend } from "@/lib/community/friends"
import { requireUser } from "@/lib/route-guards"

export async function GET(request: NextRequest) {
  const guard = await requireUser(request)
  if (!guard.ok) return guard.response
  return answer(async () => ({ friends: await listFriends(guard.discordId) }))
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null)
  const guard = await requireUser(request, body?.discordId)
  if (!guard.ok) return guard.response
  return answer(async () => {
    await slowDown(guard.discordId)
    await befriend(guard.discordId, body?.handle)
    return { friends: await listFriends(guard.discordId) }
  })
}

export async function DELETE(request: NextRequest) {
  const body = await request.json().catch(() => null)
  const guard = await requireUser(request, body?.discordId)
  if (!guard.ok) return guard.response
  return answer(async () => {
    await unfriend(guard.discordId, body?.handle)
    return { friends: await listFriends(guard.discordId) }
  })
}
