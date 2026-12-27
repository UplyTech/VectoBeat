import { headers } from "next/headers"
import { NextRequest } from "next/server"
import { getUserRole } from "@/lib/db"
import { requireUser } from "@/lib/route-guards"
import { isTeamRole, type TeamRole } from "./roles"

export type TeamSession = { id: string; name: string; avatarUrl: string | null; role: TeamRole }

/** The person of the team behind a page, checked like in the routes. `reason` says why there is none. */
export const teamSession = async (): Promise<{ session: TeamSession } | { session: null; reason: "guest" | "not_team" }> => {
  const guard = await requireUser(new NextRequest("http://page.internal/", { headers: new Headers(await headers()) }))
  if (!guard.ok) return { session: null, reason: "guest" }
  const role = await getUserRole(guard.discordId)
  if (!isTeamRole(role)) return { session: null, reason: "not_team" }
  return { session: { id: guard.discordId, name: guard.user?.displayName || guard.user?.username || "", avatarUrl: guard.user?.avatarUrl ?? null, role } }
}
