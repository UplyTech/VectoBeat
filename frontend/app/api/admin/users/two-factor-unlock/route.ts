import { type NextRequest, NextResponse } from "next/server"
import { getUserContact, recordAccountSecurityAudit, unlockTwoFactor } from "@/lib/db"
import { recipientLanguage } from "@/lib/email-language"
import { sendTwoFactorAlertEmail } from "@/lib/email-notifications"
import { requireTeam } from "@/lib/route-guards"

/**
 * Staff only (R6-1): lifts the 2FA lock of an account after the owner was
 * verified out of band (support ticket). Resets the failures in a row, the
 * window counter and any backoff lock; the owner then signs in with a code.
 *
 * R7-4: a lasting audit entry (staff id, target, time) is written first; if
 * that fails nothing is unlocked. The owner always gets an email, also with
 * login alerts off, so an unlock talked out of support does not go unseen.
 */
export async function POST(request: NextRequest) {
  try {
    const { discordId, targetId } = await request.json()
    const guard = await requireTeam(request, "people", "change", discordId)
    if (!guard.ok) return guard.response
    if (typeof targetId !== "string" || !/^\d{5,32}$/.test(targetId)) {
      return NextResponse.json({ error: "targetId is required" }, { status: 400 })
    }
    await recordAccountSecurityAudit({
      targetId,
      actorId: guard.discordId,
      action: "two_factor_unlock",
      description: "Staff lifted the two-factor locks of the account",
    })
    const unlocked = await unlockTwoFactor(targetId)
    try {
      const contact = await getUserContact(targetId)
      if (contact.email) {
        await sendTwoFactorAlertEmail({ to: contact.email, kind: "staff-unlock", language: await recipientLanguage({ discordId: targetId }) })
      }
    } catch (error) {
      console.error("[VectoBeat] Failed to notify the owner about a 2FA unlock:", error)
    }
    return NextResponse.json({ success: true, unlocked })
  } catch (error) {
    console.error("[VectoBeat] Failed to lift 2FA lock:", error)
    return NextResponse.json({ error: "Failed to lift 2FA lock" }, { status: 500 })
  }
}
