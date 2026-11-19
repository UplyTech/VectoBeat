import { type NextRequest, NextResponse } from "next/server"
import { unsubscribeNewsletter } from "@/lib/newsletter"
import { newsletterStatusRedirect, readNewsletterToken } from "@/lib/newsletter-request"

// Two callers: the button on /newsletter (form post, answered with a
// redirect) and mail programs using the List-Unsubscribe header with
// List-Unsubscribe-Post (RFC 8058 one-click, answered with 200).
export async function POST(request: NextRequest) {
  const { token, oneClick } = await readNewsletterToken(request)
  const removed = await unsubscribeNewsletter(token)
  if (oneClick) {
    return new NextResponse(removed ? "unsubscribed" : "unknown token", { status: removed ? 200 : 404 })
  }
  return newsletterStatusRedirect(request, removed ? "unsubscribed" : "invalid")
}
