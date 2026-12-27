import { type NextRequest } from "next/server"
import { answer, slowDown } from "@/lib/community/core"
import { report } from "@/lib/community/moderation"
import { requireUser } from "@/lib/route-guards"

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null)
  const guard = await requireUser(request, body?.discordId)
  if (!guard.ok) return guard.response
  return answer(async () => {
    await slowDown(guard.discordId)
    return report(guard.discordId, body)
  })
}
