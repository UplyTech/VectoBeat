import { NextResponse } from "next/server"
import { getBotStatus } from "@/lib/bot-status"

export const dynamic = "force-dynamic"

const number = (...values: unknown[]) => values.map(Number).find((value) => Number.isFinite(value) && value > 0) ?? null

/** Public: only whether the bot runs and how fast it answers. No server names, no tokens. */
export async function GET() {
  const status = await getBotStatus().catch(() => null)
  return NextResponse.json(
    {
      online: Boolean(status),
      latencyMs: status ? number(status.latencyMs, status.latency_ms, status.latency, status.averageLatency) : null,
      uptimeSeconds: status ? number(status.uptimeSeconds, status.uptime_seconds, status.uptime) : null,
      checkedAt: new Date().toISOString(),
    },
    { headers: { "Cache-Control": "no-store" } },
  )
}
