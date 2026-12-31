import { type NextRequest, NextResponse } from "next/server"
import { recipientLanguage } from "@/lib/email-language"
import { normalizeNewsletterEmail, requestNewsletterSubscription } from "@/lib/newsletter"

// Double opt-in: the sign-up only sends a confirmation mail. The answer is
// the same whether the address is new, pending or already confirmed.
export async function POST(request: NextRequest) {
  try {
    const { email, name } = await request.json()
    const normalized = normalizeNewsletterEmail(email)
    if (!normalized) {
      return NextResponse.json({ error: "Valid email is required" }, { status: 400 })
    }

    const language = await recipientLanguage({ email: normalized, request })
    const result = await requestNewsletterSubscription(normalized, typeof name === "string" ? name : null, language)
    if (result.status === "error" || result.status === "unavailable" || result.status === "mail-failed") {
      return NextResponse.json({ error: "Unable to subscribe right now" }, { status: 503 })
    }
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("[VectoBeat] Newsletter subscribe failed:", error)
    return NextResponse.json({ error: "Unable to subscribe right now" }, { status: 500 })
  }
}
