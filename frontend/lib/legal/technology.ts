import { LEGAL_UPDATED } from "./company"
import { p, ul, type LegalDocumentSet } from "./types"

/**
 * "Technik, die wir nutzen" replaces the former partner page (issue #55, F10):
 * there are no written partnerships, so the page lists names only, without
 * third-party logos. Each entry is something the repository or the hosting
 * setup actually uses.
 */
export const technology: LegalDocumentSet = {
  de: {
    title: "Technik, die wir nutzen",
    lead: "Diese Dienste und Projekte stecken hinter VectoBeat. Es sind keine Partnerschaften; wir nutzen sie als Kunde oder als Open-Source-Software.",
    updated: LEGAL_UPDATED,
    sections: [
      {
        id: "betrieb",
        title: "Betrieb",
        blocks: [ul("24fire: gemieteter Server", "Docker und Traefik", "mailcow: eigener Mailserver", "CrowdSec: Schutz vor Angriffen", "Let's Encrypt: TLS-Zertifikate", "Cloudflare: Domains und Proxy")],
      },
      {
        id: "plattform",
        title: "Plattform und Zahlungen",
        blocks: [ul("Discord: Plattform für Bot und Anmeldung", "Stripe: Zahlungsabwicklung")],
      },
      {
        id: "software",
        title: "Software",
        blocks: [
          ul(
            "Next.js und React: Website und Panel",
            "Prisma und MySQL: Datenbank",
            "Redis: Warteschlangen und Zwischenspeicher",
            "Socket.IO: Live-Updates im Panel",
            "Python und discord.py: Bot",
            "Lavalink: Audioserver",
            "Prometheus-Client: Betriebskennzahlen",
            "LRCLIB: Liedtexte",
          ),
        ],
      },
      {
        id: "hinweis",
        title: "Hinweis",
        blocks: [p("Alle Namen sind Marken ihrer jeweiligen Inhaber. Keiner dieser Anbieter unterstützt oder prüft VectoBeat.")],
      },
    ],
  },
  en: {
    title: "Technology we use",
    lead: "These services and projects are behind VectoBeat. They are not partnerships; we use them as a customer or as open-source software.",
    updated: LEGAL_UPDATED,
    sections: [
      {
        id: "betrieb",
        title: "Operations",
        blocks: [ul("24fire: rented server", "Docker and Traefik", "mailcow: own mail server", "CrowdSec: protection against attacks", "Let's Encrypt: TLS certificates", "Cloudflare: domains and proxy")],
      },
      {
        id: "plattform",
        title: "Platform and payments",
        blocks: [ul("Discord: platform for the bot and sign-in", "Stripe: payment processing")],
      },
      {
        id: "software",
        title: "Software",
        blocks: [
          ul(
            "Next.js and React: website and panel",
            "Prisma and MySQL: database",
            "Redis: queues and cache",
            "Socket.IO: live updates in the panel",
            "Python and discord.py: bot",
            "Lavalink: audio server",
            "Prometheus client: operating metrics",
            "LRCLIB: lyrics",
          ),
        ],
      },
      {
        id: "hinweis",
        title: "Note",
        blocks: [p("All names are trademarks of their respective owners. None of these providers endorses or reviews VectoBeat.")],
      },
    ],
  },
}
