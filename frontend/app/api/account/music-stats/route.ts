import { type NextRequest, NextResponse } from "next/server"
import { handlePersonalStats } from "@/lib/personal-stats"

/** Look at the own music statistics, switch them on or off, or delete them. */
export async function POST(request: NextRequest) {
  const { status, body } = await handlePersonalStats(request, await request.json().catch(() => null))
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } })
}
