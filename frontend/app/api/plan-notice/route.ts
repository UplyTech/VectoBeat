import { type NextRequest, NextResponse } from "next/server"
import { verifyRequestForUser } from "@/lib/auth"
import { recipientLanguage } from "@/lib/email-language"
import { normalizeNewsletterEmail } from "@/lib/newsletter"
import { askByAccount, askByEmail, hasPlanNotice, leaveByAccount } from "@/lib/plan-notice"

const answer = (body: object, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } })
const refused = () => answer({ error: "unauthorized" }, 401)

/** Is this signed-in person entered? */
export async function GET(request: NextRequest) {
  const discordId = request.nextUrl.searchParams.get("discordId") ?? ""
  if (!(await verifyRequestForUser(request, discordId)).valid) return refused()
  return answer({ on: await hasPlanNotice(discordId).catch(() => false) })
}

/** `{ discordId }` enters a signed-in person, `{ email }` sends a confirmation mail and answers the same for every address. */
export async function POST(request: NextRequest) {
  const { email, discordId } = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>
  try {
    if (typeof discordId === "string" && !email) {
      const auth = await verifyRequestForUser(request, discordId)
      if (!auth.valid) return refused()
      const language = await recipientLanguage({ email: auth.user?.email ?? "", request })
      return answer({ status: await askByAccount({ id: discordId, email: auth.user?.email }, language) })
    }
    const address = normalizeNewsletterEmail(email)
    if (!address) return answer({ error: "invalid_email" }, 400)
    const entered = await askByEmail(address, await recipientLanguage({ email: address, request }))
    return entered ? answer({ status: "mail_sent" }) : answer({ error: "unavailable" }, 503)
  } catch (error) {
    console.error("[VectoBeat] Plan notice failed:", error)
    return answer({ error: "unavailable" }, 503)
  }
}

export async function DELETE(request: NextRequest) {
  const { discordId } = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>
  if (typeof discordId !== "string" || !(await verifyRequestForUser(request, discordId)).valid) return refused()
  try {
    await leaveByAccount(discordId)
    return answer({ on: false })
  } catch (error) {
    console.error("[VectoBeat] Plan notice not removed:", error)
    return answer({ error: "unavailable" }, 503)
  }
}
