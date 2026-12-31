import { buildPageMetadata } from "@/lib/seo"
import { getText } from "@/lib/ui-language-server"

export async function partyMetadata() {
  const text = await getText()
  return buildPageMetadata({ title: text({ en: "Party view | VectoBeat", de: "Partyansicht | VectoBeat" }), description: text({ en: "Cover, lyrics and light for the big screen.", de: "Cover, Liedtext und Licht für den großen Bildschirm." }), path: "/control-panel/party", noindex: true, language: text.language })
}
