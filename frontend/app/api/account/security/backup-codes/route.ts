import { type NextRequest, NextResponse } from "next/server"
import { countBackupCodes, getUserSecurity, listBackupCodes, regenerateBackupCodes } from "@/lib/db"
import { verifyRequestForUser } from "@/lib/auth"
import { requireUser } from "@/lib/route-guards"
import { checkTwoFactorCode, twoFactorFailureInit } from "@/lib/two-factor-check"

export async function GET(request: NextRequest) {
  const discordId = request.nextUrl.searchParams.get("discordId")
  if (!discordId) {
    return NextResponse.json({ error: "discordId is required" }, { status: 400 })
  }

  const auth = await verifyRequestForUser(request, discordId)
  if (!auth.valid) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  // Hashed codes (R6-12) are shown once, when generated; only codes stored
  // encrypted before can still be listed. The count covers both.
  const [codes, remaining] = await Promise.all([listBackupCodes(discordId), countBackupCodes(discordId)])
  return NextResponse.json({ codes, remaining })
}

/**
 * Replaces the backup codes (R7-2): only while 2FA is on, and only with a
 * valid current TOTP code (step-up). A stolen session cookie alone cannot
 * mint a lasting second factor, and codes cannot exist before 2FA is on.
 */
export async function POST(request: NextRequest) {
  const { discordId, code } = await request.json()
  if (!discordId) {
    return NextResponse.json({ error: "discordId is required" }, { status: 400 })
  }

  const guard = await requireUser(request, discordId)
  if (!guard.ok) return guard.response

  try {
    const security = await getUserSecurity(discordId)
    if (!security.twoFactorEnabled) {
      return NextResponse.json({ error: "Turn on two-factor authentication before generating backup codes." }, { status: 409 })
    }
    if (typeof code !== "string" || !code.trim()) {
      return NextResponse.json({ error: "A current 2FA code is required to generate backup codes." }, { status: 400 })
    }
    const result = await checkTwoFactorCode(discordId, code.trim(), {
      requireEnabled: true,
      sessionHash: guard.sessionHash,
      sessionConfirmed: true,
    })
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, twoFactorFailureInit(result))
    }
    const codes = await regenerateBackupCodes(discordId)
    return NextResponse.json({ codes })
  } catch (error) {
    console.error("[VectoBeat] Failed to regenerate backup codes:", error)
    return NextResponse.json({ error: "Failed to generate backup codes" }, { status: 500 })
  }
}
