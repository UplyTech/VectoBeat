import { NextRequest, NextResponse } from "next/server"
import { getUserRole, listAdminUsers, setUserRole, type UserRole } from "@/lib/db"
import { requireTeam } from "@/lib/route-guards"
import { auditTeam } from "@/lib/team/audit"
import { isTeamRole, mayGiveRoles } from "@/lib/team/roles"
import { normalizeRole } from "@/lib/utils/normalization"

export async function GET(request: NextRequest) {
  const discordId = request.nextUrl.searchParams.get("discordId")
  if (!discordId) {
    return NextResponse.json({ error: "discordId is required" }, { status: 400 })
  }

  const guard = await requireTeam(request, "people", "see", discordId)
  if (!guard.ok) return guard.response

  const users = await listAdminUsers()
  return NextResponse.json({ users })
}

export async function PATCH(request: NextRequest) {
  try {
    const { discordId, targetId, role } = await request.json()
    if (!discordId || !targetId || !role) {
      return NextResponse.json({ error: "discordId, targetId, and role are required" }, { status: 400 })
    }

    const guard = await requireTeam(request, "people", "change", discordId)
    if (!guard.ok) return guard.response

    if (typeof targetId !== "string" || !/^\d{5,32}$/.test(targetId) || normalizeRole(role) !== role) {
      return NextResponse.json({ error: "Invalid role" }, { status: 400 })
    }
    // Only the owner decides who belongs to the team, and nobody changes their own role by accident.
    if (targetId === guard.discordId || (!mayGiveRoles(guard.role) && (isTeamRole(role) || isTeamRole(await getUserRole(targetId))))) {
      return NextResponse.json({ error: "forbidden" }, { status: 403 })
    }
    await auditTeam(guard, "people", "give_role", targetId, { role })

    const updatedRole = await setUserRole(targetId, role as UserRole)
    return NextResponse.json({ success: true, role: updatedRole })
  } catch (error) {
    console.error("[VectoBeat] Failed to update user role:", error)
    return NextResponse.json({ error: "Unable to update user role" }, { status: 500 })
  }
}
