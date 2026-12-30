import { NextResponse, type NextRequest } from "next/server"
import { readOverlay } from "@/lib/connections/overlay"

/** The song for the overlay of a stream. Whoever knows the address may read it. */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ secret: string }> }) {
  const { status, body } = await readOverlay((await params).secret).catch(() => ({ status: 503, body: { error: "away" } }))
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } })
}
