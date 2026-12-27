import { NextRequest, NextResponse } from "next/server"
import { emitBotControl } from "@/lib/bot-control"
import { requireTeam } from "@/lib/route-guards"
import { auditTeam } from "@/lib/team/audit"

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null)
  const discordId = typeof body?.discordId === "string" ? body.discordId : null
  const reason = typeof body?.reason === "string" ? body.reason : "admin_initiated"

  if (!discordId) {
    return NextResponse.json({ error: "discordId is required" }, { status: 400 })
  }

  const guard = await requireTeam(request, "bot", "change", discordId)
  if (!guard.ok) return guard.response
  await auditTeam(guard, "bot", "bot_control", "hot_patch")

  const ok = await emitBotControl("/control/hot-patch", { reason, actor: discordId })
  if (!ok) {
    return NextResponse.json({ error: "hot_patch_failed" }, { status: 502 })
  }

  return NextResponse.json({ ok: true, reason })
}
