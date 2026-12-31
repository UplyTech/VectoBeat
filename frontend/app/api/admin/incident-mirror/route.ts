import { NextRequest, NextResponse } from "next/server"
import { getServerSettings, getGuildSubscriptionTier, createIncidentMirror } from "@/lib/db"
import { requireTeam } from "@/lib/route-guards"
import { auditTeam } from "@/lib/team/audit"

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null)
  const discordId = typeof body?.discordId === "string" ? body.discordId : null
  const sourceGuildId = typeof body?.sourceGuildId === "string" ? body.sourceGuildId.trim() : ""
  const targetLabel =
    typeof body?.targetLabel === "string" && body.targetLabel.trim() ? body.targetLabel.trim().toLowerCase() : "staging"

  if (!discordId || !sourceGuildId) {
    return NextResponse.json({ error: "discordId and sourceGuildId are required" }, { status: 400 })
  }

  const guard = await requireTeam(request, "servers", "change", discordId)
  if (!guard.ok) return guard.response
  await auditTeam(guard, "servers", "copy_settings", sourceGuildId)

  try {
    const [settings, tier] = await Promise.all([getServerSettings(sourceGuildId), getGuildSubscriptionTier(sourceGuildId)])
    const snapshot = await createIncidentMirror({
      sourceGuildId,
      targetLabel,
      settings,
      tier,
      createdBy: discordId,
    })
    if (!snapshot) {
      return NextResponse.json({ error: "unable_to_snapshot" }, { status: 500 })
    }
    return NextResponse.json({ snapshot })
  } catch (error) {
    console.error("[VectoBeat] Failed to create incident mirror:", error)
    return NextResponse.json({ error: "unable_to_snapshot" }, { status: 500 })
  }
}
