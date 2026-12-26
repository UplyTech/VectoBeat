import { buildPageMetadata } from "@/lib/seo"
import { getText } from "@/lib/ui-language-server"

export async function generateMetadata() {
  const text = await getText()
  return buildPageMetadata({
    title: text({ en: "Support | VectoBeat", de: "Hilfe | VectoBeat" }),
    description: text({ en: "Get help with VectoBeat: open a ticket, check your open cases or find the answer to common questions.", de: "Hilfe zu VectoBeat: Öffne ein Ticket, sieh nach deinen offenen Fällen oder finde Antworten auf häufige Fragen." }),
    path: "/support-desk",
    keywords: ["vectobeat support", "discord bot help", "vectobeat troubleshooting", "vectobeat billing"],
    language: text.language,
  })
}
