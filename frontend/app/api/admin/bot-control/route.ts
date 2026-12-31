import { NextRequest, NextResponse } from "next/server"
import { sendBotControlAction } from "@/lib/bot-status"
import { requireTeam } from "@/lib/route-guards"
import { auditTeam } from "@/lib/team/audit"

const ACTIONS: Record<string, string> = {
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

    if (action === "restart_frontend") {
      // Ends like `docker stop` does, and Docker starts the website again. The answer goes out first.
      setTimeout(() => process.kill(process.pid, "SIGTERM"), 1000)
      return NextResponse.json({ ok: true })
    }
    // Only a command on the server can stop the bot for good, because Docker would start it again.
    if (!(await sendBotControlAction(ACTIONS[action]))) return NextResponse.json({ error: action === "stop" ? "stop_not_set_up" : "service_away" }, { status: 502 })

    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error("[VectoBeat] Bot control failed:", error)
    return NextResponse.json({ error: "internal_error" }, { status: 500 })
  }
}
