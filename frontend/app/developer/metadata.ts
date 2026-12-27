import { buildPageMetadata } from "@/lib/seo"
import { getText } from "@/lib/ui-language-server"

export async function generateMetadata() {
  const text = await getText()
  return buildPageMetadata({
    title: text({ en: "Developers | VectoBeat API and webhooks", de: "Für Entwickler | VectoBeat-API und Webhooks" }),
    description: text({ en: "Read the queue, add songs, control the player and receive events. All calls with examples in curl, JavaScript and Python.", de: "Warteschlange lesen, Lieder hinzufügen, den Player steuern und Ereignisse empfangen. Alle Anfragen mit Beispielen in curl, JavaScript und Python." }),
    path: "/developer",
    keywords: ["vectobeat api", "discord music bot api", "vectobeat webhooks", "discord integration"],
    language: text.language,
  })
}
