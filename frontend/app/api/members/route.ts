import { type NextRequest, NextResponse } from "next/server"
import { handleMemberAction } from "@/lib/member-access"

export async function POST(request: NextRequest) {
  const { status, body } = await handleMemberAction(request, await request.json().catch(() => null))
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } })
}
