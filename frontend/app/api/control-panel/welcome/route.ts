import { type NextRequest, NextResponse } from "next/server"
import { welcomeHandlers } from "@/lib/welcome-setup"

const NO_STORE = { headers: { "Cache-Control": "no-store" } }

/** What /welcome can offer for one server. */
export async function GET(request: NextRequest) {
  const { status, body } = await welcomeHandlers.info(request, Object.fromEntries(request.nextUrl.searchParams))
  return NextResponse.json(body, { status, ...NO_STORE })
}

/** All answers in one request. */
export async function POST(request: NextRequest) {
  const { status, body } = await welcomeHandlers.save(request, await request.json().catch(() => null))
  return NextResponse.json(body, { status, ...NO_STORE })
}
