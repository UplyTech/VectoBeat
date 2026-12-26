import { buildPageMetadata } from "@/lib/seo"
import { getText } from "@/lib/ui-language-server"

export async function generateMetadata() {
  const text = await getText()
  return buildPageMetadata({
    title: "Blog | VectoBeat",
    description: text({ en: "News, guides and updates about VectoBeat: music on Discord, new releases and stories from the community.", de: "Neues, Anleitungen und Updates zu VectoBeat: Musik auf Discord, neue Versionen und Geschichten aus der Community." }),
    path: "/blog",
    language: text.language,
  })
}
