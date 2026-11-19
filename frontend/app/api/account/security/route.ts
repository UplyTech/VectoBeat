import { type NextRequest, NextResponse } from "next/server"
import { getUserSecurity, updateUserSecurity } from "@/lib/db"
import { requireUser } from "@/lib/route-guards"
import { checkTwoFactorCode, twoFactorFailureInit } from "@/lib/two-factor-check"

// The TOTP secret never leaves the server here; setup hands it out once, while 2FA is off.
const withoutSecret = <T extends { twoFactorSecret?: unknown }>(security: T) => {
  const { twoFactorSecret: _secret, ...rest } = security
  return rest
}

export async function GET(request: NextRequest) {
  const discordId = request.nextUrl.searchParams.get("discordId")
  if (!discordId) {
    return NextResponse.json({ error: "discordId is required" }, { status: 400 })
  }

  const guard = await requireUser(request, discordId)
  if (!guard.ok) return guard.response

  try {
    const security = await getUserSecurity(discordId)
    return NextResponse.json(withoutSecret(security))
  } catch (error) {
    console.error("[VectoBeat] Failed to load security settings:", error)
    return NextResponse.json({ error: "Failed to load security settings" }, { status: 500 })
  }
}

/**
 * Changes loginAlerts and lastPasswordChange freely. 2FA itself:
 * - turning it on only via setup + verify (proof of the new secret),
 * - turning it off only with a valid current code (`code`),
 * - the secret cannot be set from outside at all.
 */
export async function PUT(request: NextRequest) {
  try {
    const { discordId, code, ...updates } = await request.json()
    if (!discordId) {
      return NextResponse.json({ error: "discordId is required" }, { status: 400 })
    }

    const guard = await requireUser(request, discordId)
    if (!guard.ok) return guard.response

    if ("twoFactorSecret" in updates) {
      return NextResponse.json({ error: "The 2FA secret cannot be set directly. Use the 2FA setup." }, { status: 400 })
    }

    const sanitized: Record<string, any> = {}
    for (const key of ["loginAlerts", "lastPasswordChange"]) {
      if (key in updates) {
        sanitized[key] = updates[key]
      }
    }

    if ("twoFactorEnabled" in updates) {
      const current = await getUserSecurity(discordId)
      if (updates.twoFactorEnabled === true && !current.twoFactorEnabled) {
        return NextResponse.json({ error: "Turn on 2FA through the setup and a verification code." }, { status: 400 })
      }
      if (updates.twoFactorEnabled === false && current.twoFactorEnabled) {
        if (typeof code !== "string" || !code.trim()) {
          return NextResponse.json({ error: "A current 2FA code is required to turn 2FA off." }, { status: 400 })
        }
        const result = await checkTwoFactorCode(discordId, code, { requireEnabled: true, sessionHash: guard.sessionHash, sessionConfirmed: true })
        if (!result.ok) {
          return NextResponse.json({ error: result.error }, twoFactorFailureInit(result))
        }
        sanitized.twoFactorEnabled = false
        sanitized.twoFactorSecret = null
      }
    }

    const security = await updateUserSecurity(discordId, sanitized)
    return NextResponse.json(withoutSecret(security))
  } catch (error) {
    console.error("[VectoBeat] Failed to update security settings:", error)
    return NextResponse.json({ error: "Failed to update security settings" }, { status: 500 })
  }
}
