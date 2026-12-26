import { type NextRequest, NextResponse } from "next/server"
import { teamInvite } from "@/lib/team-invite"

/** A new link into the team, for people who manage the server. The old one stops working. */
export async function POST(request: NextRequest) {
  const { status, body } = await teamInvite.create(request, await request.json().catch(() => null))
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } })
}

/** Join the team with a link. */
export async function PUT(request: NextRequest) {
  const { status, body } = await teamInvite.join(request, await request.json().catch(() => null))
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } })
}
