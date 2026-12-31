import type { NextRequest } from "next/server"
import { isOnline, isStandard, isUiLanguage } from "./i18n/languages"
import { getPrismaClient } from "./prisma"
import { LANGUAGE_KEY, detectUiLanguage, type UiLanguage } from "./ui-language-detect"
import { loadLanguage } from "./translations"
import { logError } from "./utils/error-handling"

type LanguageRequest = Pick<NextRequest, "headers" | "cookies" | "nextUrl">

/** Language of a download or answer: `?lang=`, then the visitor's choice, then the browser. */
export const requestLanguage = (request: LanguageRequest): UiLanguage => {
  const wanted = request.nextUrl.searchParams.get("lang")
  if (isOnline(wanted)) return wanted
  return detectUiLanguage(request.cookies.get(LANGUAGE_KEY)?.value, request.headers.get("accept-language"))
}

const storedLanguage = async (discordId?: string | null, email?: string | null) => {
  if (!discordId && !email) return null
  try {
    const db = getPrismaClient()
    if (!db) return null
    const id = discordId || (await db.userContact.findFirst({ where: { email: email! }, select: { discordId: true } }))?.discordId
    if (!id) return null
    const row = await db.userPreference.findUnique({ where: { discordId: id }, select: { preferredLanguage: true } })
    const code = row?.preferredLanguage?.toLowerCase().split(/[-_]/)[0]
    return isUiLanguage(code) ? code : null
  } catch (error) {
    logError("Failed to load the language of a mail recipient", error)
    return null
  }
}

/**
 * Language of a mail: the preference stored with the recipient's account, then
 * the language of the request, then German. Pass `request` only if the
 * recipient sent it, not for mails that staff or a stranger set off.
 */
export const recipientLanguage = async ({
  discordId,
  email,
  request,
}: {
  discordId?: string | null
  email?: string | null
  request?: LanguageRequest
}): Promise<UiLanguage> => {
  const language = (await storedLanguage(discordId, email)) ?? (request ? requestLanguage(request) : "de")
  if (!isStandard(language)) await loadLanguage(language)
  return language
}
