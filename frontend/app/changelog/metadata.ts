import { buildPageMetadata } from "@/lib/seo"
import { getText } from "@/lib/ui-language-server"

export async function generateMetadata() {
  const text = await getText()
  return buildPageMetadata({
    title: text({ en: "Changelog | VectoBeat", de: "Änderungen | VectoBeat" }),
    description: text({ en: "What is new in VectoBeat: features, improvements and fixes of every release.", de: "Was in VectoBeat neu ist: Funktionen, Verbesserungen und behobene Fehler jeder Version." }),
    path: "/changelog",
    keywords: ["vectobeat changelog", "discord bot updates", "release notes", "vectobeat releases"],
    language: text.language,
  })
}
