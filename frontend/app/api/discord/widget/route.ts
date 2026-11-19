import { NextResponse } from "next/server"
import { getCachedDiscordWidgetSummary } from "@/lib/discord-widget"

// Public counts only. The browser asks us instead of discord.com (issue #55).
export async function GET() {
  const summary = await getCachedDiscordWidgetSummary()
  if (!summary) {
    return NextResponse.json({ error: "unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } })
  }
  return NextResponse.json(summary, { headers: { "Cache-Control": "public, max-age=60" } })
}
