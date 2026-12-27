import type { Words } from "@/lib/i18n/translate"

export const REPORT_WORDS: Record<string, Words> = {
  insult: { en: "It insults somebody", de: "Es beleidigt jemanden" },
  advertising: { en: "It is advertising or fraud", de: "Es ist Werbung oder Betrug" },
  private_data: { en: "It gives away private things", de: "Es verrät etwas Privates" },
  illegal: { en: "It is illegal", de: "Es ist verboten" },
  other: { en: "Something else", de: "Etwas anderes" },
}
