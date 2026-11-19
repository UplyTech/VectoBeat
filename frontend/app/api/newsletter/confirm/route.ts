import type { NextRequest } from "next/server"
import { confirmNewsletterSubscription } from "@/lib/newsletter"
import { newsletterStatusRedirect, readNewsletterToken } from "@/lib/newsletter-request"

// Confirmation needs a POST from the page /newsletter (button), so link
// scanners in mail programs that open every link do not confirm by accident.
export async function POST(request: NextRequest) {
  const { token } = await readNewsletterToken(request)
  const confirmed = await confirmNewsletterSubscription(token)
  return newsletterStatusRedirect(request, confirmed ? "confirmed" : "invalid")
}
