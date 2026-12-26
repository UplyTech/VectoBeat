import { existsSync } from "node:fs"
import path from "node:path"
import { LANGUAGE_CODES } from "./i18n/languages"

/** Languages the product film exists in: public/film/vectobeat-<code>.mp4. */
export const filmLanguages = () => LANGUAGE_CODES.filter((code) => existsSync(path.join(process.cwd(), "public", "film", `vectobeat-${code}.mp4`)))
