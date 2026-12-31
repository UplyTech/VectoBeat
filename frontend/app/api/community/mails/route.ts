import { type NextRequest, NextResponse } from "next/server"
import { stopMails } from "@/lib/community/mails"
import { readNewsletterToken } from "@/lib/newsletter-request"

/** From the button on /community/mails, or with one click from the mail program (RFC 8058). */
export async function POST(request: NextRequest) {
  const kind = request.nextUrl.searchParams.get("kind")
  const { token, oneClick } = await readNewsletterToken(request)
  const done = await (async () => stopMails(token, kind))().catch(() => false)
  if (oneClick) return new NextResponse(done ? "unsubscribed" : "unknown token", { status: done ? 200 : 404 })
  return NextResponse.redirect(new URL(`/community/mails?status=${done ? "off" : "invalid"}`, process.env.NEXT_PUBLIC_URL || request.nextUrl.origin), 303)
}
