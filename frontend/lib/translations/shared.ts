/** What several files here share. */
import { community, type Db } from "../community/core"
import { LANGUAGES, STANDARD_LANGUAGES, type UiLanguage } from "../i18n/languages"
import { MORE_CATALOGS } from "../i18n/more-catalogs"
import { isFarEnough } from "../i18n/share"
import { LISTS } from "../i18n/source-texts"
import type { Deps } from "./common"
import { countDone } from "./listing"

const ORDER = Object.keys(LANGUAGES) as UiLanguage[]

/** Languages whose files alone are far enough, for a website without its database. */
let ready: UiLanguage[] | null = null

export const onlineLanguages = async ({ db = community(), texts = LISTS }: Deps = {}): Promise<UiLanguage[]> => {
  const files = texts === LISTS && ready ? ready : ORDER.filter((code) => MORE_CATALOGS[code] && Object.keys(MORE_CATALOGS[code]).length > 0 && isFarEnough(countDone(code, new Set(), texts)))
  if (texts === LISTS) ready = files
  const rows: Db[] = await db.onlineLanguage.findMany()
  return ORDER.filter((code) => (STANDARD_LANGUAGES as readonly string[]).includes(code) || files.includes(code) || rows.some((row) => row.language === code))
}
