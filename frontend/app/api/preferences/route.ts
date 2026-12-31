import { type NextRequest, NextResponse } from "next/server"
import { getUserPreferences, updateUserPreferences } from "@/lib/db"
import { requestLanguage } from "@/lib/email-language"
import { isOnline, isStandard, isUiLanguage } from "@/lib/i18n/languages"
import { requireUser } from "@/lib/route-guards"
import { refreshOnline } from "@/lib/translations"

export async function GET(request: NextRequest) {
  const discordId = request.nextUrl.searchParams.get("discordId")
  if (!discordId) {
    return NextResponse.json({ error: "discordId query param required" }, { status: 400 })
  }
  // Name, birth date and postal address: only for the account itself.
  const guard = await requireUser(request, discordId)
  if (!guard.ok) return guard.response

  const prefs = await getUserPreferences(discordId)
  return NextResponse.json(prefs)
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json()
    const { discordId, ...updates } = body
    if (!discordId) {
      return NextResponse.json({ error: "discordId is required" }, { status: 400 })
    }

    const guard = await requireUser(request, discordId)
    if (!guard.ok) return guard.response

    const allowedKeys = [
      "emailUpdates",
      "productUpdates",
      "weeklyDigest",
      "smsAlerts",
      "preferredLanguage",
      "fullName",
      "birthDate",
      "addressCountry",
      "addressState",
      "addressCity",
      "addressStreet",
      "addressHouseNumber",
      "addressPostalCode",
    ]
    const sanitizedUpdates: Record<string, any> = {}

    for (const key of allowedKeys) {
      if (key in updates) {
        sanitizedUpdates[key] = updates[key]
      }
    }

    if ("preferredLanguage" in sanitizedUpdates) {
      const wanted: unknown = sanitizedUpdates.preferredLanguage
      if (isUiLanguage(wanted) && !isStandard(wanted)) await refreshOnline()
      if (!isOnline(wanted)) {
        return NextResponse.json({ error: "Unknown language" }, { status: 400 })
      }
    } else if (!(await getUserPreferences(discordId)).preferredLanguage) {
      // First save without a choice: remember the language the person is using right now.
      sanitizedUpdates.preferredLanguage = requestLanguage(request)
    }

    const prefs = await updateUserPreferences(discordId, sanitizedUpdates)
    return NextResponse.json(prefs)
  } catch (error) {
    console.error("[VectoBeat] Failed to update preferences:", error)
    return NextResponse.json({ error: "Failed to update preferences" }, { status: 500 })
  }
}
