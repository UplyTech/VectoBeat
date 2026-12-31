import { type NextRequest, NextResponse } from "next/server"
import { handleMusicAction } from "@/lib/panel-music"

export async function POST(request: NextRequest) {
  const { status, body } = await handleMusicAction(request, await request.json().catch(() => null))
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } })
}
