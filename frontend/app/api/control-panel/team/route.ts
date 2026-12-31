import { type NextRequest, NextResponse } from "next/server"
import { verifyRequestForUser } from "@/lib/auth"
import { verifyControlPanelGuildAccess } from "@/lib/control-panel-auth"
import { getBotStatus } from "@/lib/bot-status"
import { TEAM_LIMIT, getTeam, isDiscordId, listTeamGuilds, saveTeam } from "@/lib/panel-team"

/** `?guildId=` the team of a server (managers), without it the servers on which the caller is in the team. */
export async function GET(request: NextRequest) {
  const discordId = request.nextUrl.searchParams.get("discordId")?.trim() ?? ""
  const guildId = request.nextUrl.searchParams.get("guildId")?.trim() ?? ""
  if (!guildId) {
    const auth = await verifyRequestForUser(request, discordId)
    if (!auth.valid) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
    const [guilds, status] = await Promise.all([listTeamGuilds(discordId), getBotStatus().catch(() => null)])
    const names = new Map<string, string>((Array.isArray(status?.guilds) ? status.guilds : []).map((guild: { id: string; name: string }) => [String(guild.id), guild.name]))
    const mine = guilds.filter(({ id }) => auth.user?.guilds?.some((guild) => String(guild.id) === id))
    return NextResponse.json({ guilds: mine.map((guild) => ({ ...guild, name: names.get(guild.id) ?? guild.id })) })
  }
  const access = await verifyControlPanelGuildAccess(request, discordId, guildId)
  if (!access.ok) return NextResponse.json({ error: access.code }, { status: access.status })
  return NextResponse.json({ team: await getTeam(guildId) })
}

export async function PUT(request: NextRequest) {
  const { discordId, guildId, member, remove } = (await request.json().catch(() => ({}))) as Record<string, any>
  const access = await verifyControlPanelGuildAccess(request, String(discordId ?? ""), String(guildId ?? ""))
  if (!access.ok) return NextResponse.json({ error: access.code }, { status: access.status })

  const team = await getTeam(guildId)
  if (isDiscordId(remove)) {
    const next = team.filter((entry) => entry.discordId !== remove)
    await saveTeam(guildId, discordId, next)
    return NextResponse.json({ team: next })
  }
  if (!isDiscordId(member?.discordId)) return NextResponse.json({ error: "invalid_discord_id" }, { status: 400 })
  if (team.some((entry) => entry.discordId === member.discordId)) return NextResponse.json({ error: "already_in_team" }, { status: 409 })
  if (team.length >= TEAM_LIMIT) return NextResponse.json({ error: "team_full" }, { status: 409 })
  const next = [...team, { discordId: member.discordId, name: String(member.name ?? "").trim().slice(0, 40), addedAt: new Date().toISOString() }]
  await saveTeam(guildId, discordId, next)
  return NextResponse.json({ team: next })
}
