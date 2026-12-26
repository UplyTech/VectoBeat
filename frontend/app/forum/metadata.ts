import { buildPageMetadata } from "@/lib/seo"
import { getText } from "@/lib/ui-language-server"

export async function generateMetadata() {
  const text = await getText()
  return buildPageMetadata({
    title: "Forum | VectoBeat",
    description: text({ en: "Ask questions about VectoBeat, share your setup and read how others run music on their Discord server.", de: "Stell Fragen zu VectoBeat, zeig dein Setup und lies, wie andere Musik auf ihrem Discord-Server laufen lassen." }),
    path: "/forum",
    keywords: ["vectobeat forum", "vectobeat community support", "discord music bot automation", "lavalink reliability tips", "vectobeat telemetry playbooks"],
    language: text.language,
  })
}
