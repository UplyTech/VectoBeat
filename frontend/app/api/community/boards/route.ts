import { type NextRequest, NextResponse } from "next/server"
import { answer } from "@/lib/community/core"
import { friendBoard, serverBoard, worldBoard } from "@/lib/community/boards"
import { requireUser } from "@/lib/route-guards"

export async function GET(request: NextRequest) {
  const guard = await requireUser(request)
  if (!guard.ok) return guard.response
  const kind = request.nextUrl.searchParams.get("kind")
  const serverId = request.nextUrl.searchParams.get("server") ?? ""
  if (kind === "server" && !guard.user?.guilds?.some((guild) => guild.id === serverId)) return NextResponse.json({ error: "not_a_member" }, { status: 403 })
  return answer(async () => ({ rows: await (kind === "server" ? serverBoard(serverId, guard.discordId) : kind === "friends" ? friendBoard(guard.discordId) : worldBoard(guard.discordId)) }))
}
