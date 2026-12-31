import type { Words } from "./i18n/translate"

type Topic = { slug: string; title: Words; description: Words; /** Titles this topic was seeded with before. */ was: string }

/** The topics every new installation starts with. */
export const FORUM_TOPICS: Topic[] = [
  { slug: "playbooks", was: "Playbooks & Onboarding", title: { en: "First steps", de: "Erste Schritte" }, description: { en: "Setting up the bot, channels and roles.", de: "Bot, Kanäle und Rollen einrichten." } },
  { slug: "automation", was: "Automation Recipes", title: { en: "Runs by itself", de: "Läuft von selbst" }, description: { en: "Schedules, autoplay and other things you set up once.", de: "Zeitpläne, Autoplay und alles, was du nur einmal einstellst." } },
  { slug: "resilience", was: "Status & Resilience", title: { en: "Something is stuck", de: "Etwas klemmt" }, description: { en: "No sound, delays, messages that make no sense.", de: "Kein Ton, Verzögerung, Meldungen, die niemand versteht." } },
  { slug: "compliance", was: "Compliance & Safety", title: { en: "Privacy and safety", de: "Datenschutz und Sicherheit" }, description: { en: "What is stored, who may do what, and for how long.", de: "Was gespeichert wird, wer was darf und wie lange." } },
  { slug: "previews", was: "Release Previews", title: { en: "What is coming", de: "Was als Nächstes kommt" }, description: { en: "Try new versions early and tell us what annoys you.", de: "Neue Versionen früh ausprobieren und sagen, was nervt." } },
  { slug: "moderator-lounge", was: "Moderator Lounge", title: { en: "For moderators", de: "Für Moderatoren" }, description: { en: "Rules, roles and how to keep the evening calm.", de: "Regeln, Rollen und wie der Abend ruhig bleibt." } },
]

/** Stored topics keep the name an admin gave them. Untouched defaults appear in the visitor's language. */
export const topicWords = (category: { slug: string; title: string; description?: string | null }): { title: string | Words; description: string | Words | null } => {
  const known = FORUM_TOPICS.find((topic) => topic.slug === category.slug && [topic.was, topic.title.en].includes(category.title))
  return known ? { title: known.title, description: known.description } : { title: category.title, description: category.description || null }
}
