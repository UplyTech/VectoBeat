import { type NextRequest, NextResponse } from "next/server"
import { getUserSecurity, updateUserSecurity } from "@/lib/db"
import { generateTwoFactorSecret } from "@/lib/two-factor"
import { requireUser } from "@/lib/route-guards"

export async function GET(request: NextRequest) {
  try {
    const discordId = request.nextUrl.searchParams.get("discordId")
    const username = request.nextUrl.searchParams.get("username") || "VectoBeat"
    if (!discordId) {
      return NextResponse.json({ error: "discordId is required" }, { status: 400 })
    }
    // Returns the TOTP secret: only for the account itself.
    const guard = await requireUser(request, discordId)
    if (!guard.ok) return guard.response

    const existing = await getUserSecurity(discordId)
    // While 2FA is on the secret is never handed out again and not replaced:
    // turning it off first needs a valid current code (PUT /api/account/security).
    if (existing.twoFactorEnabled) {
      return NextResponse.json(
        { error: "Two-factor authentication is already enabled. Turn it off with a current code first." },
        { status: 409 },
      )
    }

    if (existing.twoFactorSecret) {
      return NextResponse.json({
        secret: existing.twoFactorSecret,
        otpauth: generateTwoFactorSecret(username).otpauth.replace(/secret=.*?&/, `secret=${existing.twoFactorSecret}&`),
      })
    }

    const { secret, otpauth } = generateTwoFactorSecret(`${username} (${discordId})`)
    await updateUserSecurity(discordId, {
      twoFactorSecret: secret,
      twoFactorEnabled: false,
    })

    return NextResponse.json({ secret, otpauth })
  } catch (error) {
    console.error("[VectoBeat] Failed to create 2FA secret:", error)
    return NextResponse.json({ error: "Failed to generate 2FA secret" }, { status: 500 })
  }
}
