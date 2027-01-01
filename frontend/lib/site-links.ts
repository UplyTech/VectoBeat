import { DISCORD_BOT_INVITE_URL } from "./config"
import type { Words } from "./i18n/translate"

export const DISCORD_SERVER_URL = "https://discord.gg/RkZWWHW9hk"
export const REPOSITORY_URL = "https://github.com/UplyTech/VectoBeat"

type Label = Words
export type SiteLink = { href: string; label: Label; hint?: Label; external?: boolean; legal?: boolean }

const link = (href: string, en: string, de: string, hint?: [string, string], extra?: Partial<SiteLink>): SiteLink => ({
  href,
  label: { en, de },
  hint: hint && { en: hint[0], de: hint[1] },
  ...extra,
})

/** Every public page once. Header, mobile menu and footer all read from here. */
export const LINKS = {
  invite: link(DISCORD_BOT_INVITE_URL, "Get it on my server", "Auf meinen Server holen", undefined, { external: true }),
  features: link("/features", "Features", "Funktionen", ["Everything the bot and the panel do", "Alles, was Bot und Panel können"]),
  commands: link("/commands", "Commands", "Befehle", ["All slash commands with examples", "Alle Slash-Befehle mit Beispielen"]),
  moods: link("/moods", "Moods", "Stimmungen", ["Choose an evening, listen in, copy the command", "Abend wählen, reinhören, Befehl kopieren"]),
  playlists: link("/playlists", "Playlists", "Playlists", ["Collected by servers, ready to load", "Gesammelt von Servern, fertig zum Laden"]),
  glossary: link("/glossary", "Glossary", "Lexikon", ["Words around Discord and music", "Wörter rund um Discord und Musik"]),
  panel: link("/control-panel", "Control Panel", "Control Panel", ["Run your server from the browser", "Deinen Server im Browser steuern"]),
  gaming: link("/use-cases/gaming", "Gaming servers", "Gaming-Server", ["One queue for the whole squad", "Eine Warteschlange für alle"]),
  study: link("/use-cases/study", "Study groups", "Lerngruppen", ["Quiet music that keeps running", "Ruhige Musik, die weiterläuft"]),
  creators: link("/use-cases/creators", "Streamers and creators", "Streamer und Creator", ["Music your viewers pick", "Musik, die deine Zuschauer wählen"]),
  compare: link("/compare", "Compare music bots", "Musikbots vergleichen", ["What to look for in a bot", "Worauf es bei einem Bot ankommt"]),
  pricing: link("/pricing", "Pricing", "Preise"),
  enterprise: link("/enterprise", "Enterprise", "Enterprise", ["A plan for large networks", "Ein Plan für große Netzwerke"]),
  forum: link("/forum", "Forum", "Forum", ["Questions and answers", "Fragen und Antworten"]),
  ideas: link("/ideas", "Ideas", "Ideen", ["Suggest something and vote", "Etwas vorschlagen und abstimmen"]),
  achievements: link("/achievements", "Achievements", "Erfolge", ["Records, patches, pins and tickets", "Schallplatten, Aufnäher, Anstecker und Karten"]),
  events: link("/events", "Evenings together", "Gemeinsame Abende", ["Playlist of the week, quiz, listening party", "Playlist der Woche, Quiz, Hörparty"]),
  ranking: link("/ranking", "Rankings", "Ranglisten", ["Who adds the most songs", "Wer die meisten Lieder hinzufügt"]),
  blog: link("/blog", "Blog", "Blog", ["Guides and release notes", "Anleitungen und Neuigkeiten"]),
  discord: link(DISCORD_SERVER_URL, "Discord server", "Discord-Server", ["Talk to us and other admins", "Mit uns und anderen Admins reden"], { external: true }),
  refer: link("/refer", "Invite and earn", "Einladen und verdienen", ["Pro days for every server you bring", "Pro-Tage für jeden Server, den du bringst"]),
  reviews: link("/reviews", "Reviews", "Bewertungen", ["What people write", "Was Leute schreiben"]),
  translate: link("/translate", "Translate", "Übersetzen", ["Help with your language", "Hilf mit deiner Sprache"]),
  test: link("/test", "Test with us", "Mittesten", ["Try new things first", "Neues zuerst probieren"]),
  roadmap: link("/roadmap", "Roadmap", "Roadmap", ["What we are building next", "Woran wir gerade bauen"]),
  guide: link("/guide", "Guide", "Anleitung", ["From the invite to the first song", "Von der Einladung zum ersten Lied"]),
  permissions: link("/permissions", "What the bot may do", "Was der Bot darf", ["Nine rights, each with a reason", "Neun Rechte, jedes mit Grund"]),
  support: link("/support-desk", "Support", "Support", ["Tickets, contact and answers", "Tickets, Kontakt und Antworten"]),
  status: link("/status", "Status", "Status", ["Is everything running?", "Läuft alles?"]),
  stats: link("/stats", "Statistics", "Statistik", ["Live numbers from the bot", "Live-Zahlen vom Bot"]),
  developer: link("/developer", "Developers", "Entwickler", ["REST API and webhooks", "REST-API und Webhooks"]),
  about: link("/about", "About", "Über uns"),
  press: link("/press", "Press and logos", "Presse und Logos"),
  changelog: link("/changelog", "Changelog", "Changelog"),
  security: link("/security-patches", "Security updates", "Sicherheitsupdates"),
  technology: link("/technik", "Technology we use", "Technik, die wir nutzen", undefined, { legal: true }),
  newsletter: link("/newsletter", "Newsletter", "Newsletter"),
  github: link(REPOSITORY_URL, "Source code", "Quellcode", undefined, { external: true }),
  licence: link("/licence", "Licence for your own copy", "Lizenz für eigene Kopien"),
  docs: link(`${REPOSITORY_URL}#readme`, "Documentation", "Dokumentation", undefined, { external: true }),
  account: link("/account", "Account", "Konto"),
  imprint: link("/imprint", "Legal notice", "Impressum", undefined, { legal: true }),
  privacy: link("/privacy", "Privacy policy", "Datenschutz", undefined, { legal: true }),
  terms: link("/terms", "Terms", "AGB", undefined, { legal: true }),
  withdrawal: link("/widerrufsbelehrung", "Withdrawal notice", "Widerruf", undefined, { legal: true }),
  // § 312k BGB: this exact label, on every page, usable without sign-in.
  cancelContracts: link("/vertraege-kuendigen", "Cancel contracts here", "Verträge hier kündigen", undefined, { legal: true }),
} satisfies Record<string, SiteLink>

const L = LINKS

export const MENUS: Array<{ id: string; label: Label; links: SiteLink[] }> = [
  { id: "product", label: { en: "Product", de: "Produkt" }, links: [L.features, L.commands, L.panel, L.moods, L.gaming, L.study, L.creators, L.compare, L.enterprise] },
  { id: "community", label: { en: "Community", de: "Community" }, links: [L.forum, L.ideas, L.achievements, L.events, L.playlists, L.ranking, L.discord, L.blog, L.reviews, L.refer, L.translate, L.roadmap] },
  { id: "help", label: { en: "Help", de: "Hilfe" }, links: [L.guide, L.glossary, L.permissions, L.support, L.status, L.stats, L.developer] },
]

export const FOOTER_GROUPS: Array<{ label: Label; links: SiteLink[] }> = [
  { label: { en: "Product", de: "Produkt" }, links: [L.features, L.commands, L.pricing, L.enterprise, L.compare, L.moods, L.panel] },
  { label: { en: "Made for", de: "Für wen" }, links: [L.gaming, L.study, L.creators] },
  { label: { en: "Community", de: "Community" }, links: [L.discord, L.forum, L.ideas, L.achievements, L.events, L.playlists, L.ranking, L.blog, L.reviews, L.refer, L.newsletter] },
  { label: { en: "Help", de: "Hilfe" }, links: [L.guide, L.glossary, L.permissions, L.support, L.status, L.stats, L.developer, L.docs] },
  { label: { en: "Project", de: "Projekt" }, links: [L.about, L.roadmap, L.translate, L.test, L.changelog, L.security, L.github, L.licence, L.press] },
  { label: { en: "Legal", de: "Rechtliches" }, links: [L.imprint, L.privacy, L.terms, L.withdrawal, L.technology] },
]
