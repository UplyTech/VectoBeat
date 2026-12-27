import { type NextRequest } from "next/server"
import { answer, slowDown } from "@/lib/community/core"
import { favorites, ownRecords, readDesign, saveDesign } from "@/lib/community/profile"
import { requireUser } from "@/lib/route-guards"

const guildIds = (user: { guilds?: Array<{ id: string }> } | null) => (user?.guilds ?? []).map((guild) => guild.id)

export async function GET(request: NextRequest) {
  const guard = await requireUser(request)
  if (!guard.ok) return guard.response
  return answer(async () => {
    const [design, records, songs] = await Promise.all([readDesign(guard.discordId), ownRecords(guard.discordId, guildIds(guard.user)), favorites(guard.discordId).catch(() => null)])
    return { design, records, favorites: songs }
  })
}

export async function PUT(request: NextRequest) {
  const body = await request.json().catch(() => null)
  const guard = await requireUser(request, body?.discordId)
  if (!guard.ok) return guard.response
  return answer(async () => {
    await slowDown(guard.discordId)
    return { design: await saveDesign(guard.discordId, body?.design, guildIds(guard.user)) }
  })
}
