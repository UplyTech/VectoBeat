import type { NextRequest } from "next/server"
import { refreshPerson, unlocksOf } from "@/lib/community/achievement-store"
import { answer } from "@/lib/community/core"
import { account } from "@/lib/community/points"
import { requireUser } from "@/lib/route-guards"

/** Own achievements with the numbers behind them, points, and those of the servers a person is on. */
export async function GET(request: NextRequest) {
  const guard = await requireUser(request)
  if (!guard.ok) return guard.response
  return answer(async () => {
    const person = await refreshPerson(guard.discordId)
    const guilds = (guard.user?.guilds ?? []).slice(0, 100)
    const servers = (await Promise.all(guilds.map(async ({ id, name }) => ({ id, name, unlocked: await unlocksOf("server", id) })))).filter((server) => server.unlocked.length)
    return { ...person, points: await account(guard.discordId), servers }
  })
}
