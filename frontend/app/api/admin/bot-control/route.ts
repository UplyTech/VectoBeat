import { NextRequest, NextResponse } from "next/server"
import { sendBotControlAction } from "@/lib/bot-status"
import { requireTeam } from "@/lib/route-guards"
import { auditTeam } from "@/lib/team/audit"

const ACTIONS: Record<string, string> = {
  start: "start",
  restart: "restart",
  stop: "stop",
  reload: "reload",
  reload_commands: "reload-commands",
  reload_config: "reload-config",
  restart_frontend: "restart-frontend",
  hot_patch: "hot-patch",
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null)
    const discordId = typeof body?.discordId === "string" ? body.discordId : null
    const action = typeof body?.action === "string" ? body.action : null
    if (!discordId || !action || !Object.hasOwn(ACTIONS, action)) {
      return NextResponse.json({ error: "discordId and action are required" }, { status: 400 })
    }

    const guard = await requireTeam(request, "bot", "change", discordId)
    if (!guard.ok) return guard.response
    await auditTeam(guard, "bot", "bot_control", action)

    const mapped = ACTIONS[action]
    const ok = await sendBotControlAction(mapped)
    if (!ok) {
      return NextResponse.json({ error: "control_failed" }, { status: 500 })
    }

    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error("[VectoBeat] Bot control failed:", error)
    return NextResponse.json({ error: "internal_error" }, { status: 500 })
  }
}
