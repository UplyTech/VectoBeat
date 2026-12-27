import { type NextRequest, NextResponse } from "next/server"
import { readNewsletterToken } from "@/lib/newsletter-request"
import { leaveByToken } from "@/lib/plan-notice"

/** From the button on /plan-notice, or with one click from the mail program (RFC 8058). */
export async function POST(request: NextRequest) {
  const { token, oneClick } = await readNewsletterToken(request)
  const done = await leaveByToken(token).catch(() => false)
  if (oneClick) return new NextResponse(done ? "unsubscribed" : "unknown token", { status: done ? 200 : 404 })
  return NextResponse.redirect(new URL(`/plan-notice?status=${done ? "unsubscribed" : "invalid"}`, process.env.NEXT_PUBLIC_URL || request.nextUrl.origin), 303)
}
