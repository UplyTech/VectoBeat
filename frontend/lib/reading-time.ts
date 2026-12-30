import type { Words } from "./i18n/translate"

/** "4 min read" as the articles store it, in the language of the page. */
export const readingTime = (stored: string, text: (_words: Words) => string) => {
  const minutes = Number(/\d+/.exec(stored)?.[0])
  if (!minutes) return stored
  return minutes === 1 ? text({ en: "1 minute", de: "1 Minute" }) : text({ en: `${minutes} minutes`, de: `${minutes} Minuten` })
}
