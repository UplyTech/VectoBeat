import type { Metadata } from "next"
import type { Words } from "./i18n/translate"
import { getText } from "./ui-language-server"

/** Pages behind the login: a title for the tab, and nothing for search engines. */
export const privateMetadata = (title: Words) => async (): Promise<Metadata> => ({
  title: { absolute: `${(await getText())(title)} | VectoBeat` },
  robots: { index: false, follow: false },
  alternates: { canonical: null },
})
