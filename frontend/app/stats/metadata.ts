import { buildPageMetadata } from "@/lib/seo"
import { getText } from "@/lib/ui-language-server"

export async function generateMetadata() {
  const text = await getText()
  return buildPageMetadata({
    title: text({ en: "Statistics | VectoBeat, the Discord music bot", de: "Statistik | VectoBeat, der Musikbot für Discord" }),
    description: text({ en: "Live numbers from the running bot: servers, listeners, uptime and response time.", de: "Live-Zahlen vom laufenden Bot: Server, Zuhörer, Laufzeit und Antwortzeit." }),
    path: "/stats",
    keywords: ["vectobeat stats", "discord bot telemetry", "lavalink metrics", "vectobeat uptime"],
    language: text.language,
  })
}
