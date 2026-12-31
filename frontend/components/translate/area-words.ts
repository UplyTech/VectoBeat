import { Bot, Globe, LayoutDashboard, Mail, Terminal, type LucideIcon } from "lucide-react"
import type { Words } from "@/lib/i18n/translate"
import type { Area } from "@/lib/translations"

/** The parts of VectoBeat that are translated, in the order of the menu. */
export const AREA_WORDS: Record<Area, { label: Words; intro: Words; Icon: LucideIcon }> = {
  website: { label: { en: "Website", de: "Website" }, intro: { en: "The public pages, from top to bottom.", de: "Die öffentlichen Seiten, von oben nach unten." }, Icon: Globe },
  panel: { label: { en: "Control Panel", de: "Control Panel" }, intro: { en: "What people see who run a server, and their account.", de: "Was Leute sehen, die einen Server leiten, und ihr Konto." }, Icon: LayoutDashboard },
  bot: { label: { en: "Bot", de: "Bot" }, intro: { en: "What the bot says in Discord, and what stands below its commands.", de: "Was der Bot in Discord sagt und was unter seinen Befehlen steht." }, Icon: Bot },
  names: { label: { en: "Command names", de: "Befehlsnamen" }, intro: { en: "What people type after the slash. Short and clear is best.", de: "Was man nach dem Schrägstrich tippt. Kurz und klar ist am besten." }, Icon: Terminal },
  mail: { label: { en: "Mails", de: "Mails" }, intro: { en: "Mails and push messages that VectoBeat sends.", de: "Mails und Push-Nachrichten, die VectoBeat verschickt." }, Icon: Mail },
}
export const AREA_ORDER = Object.keys(AREA_WORDS) as Area[]

/** Round down: 100 % must not stand there while a sentence is missing. */
export const percentOf = ({ done, total }: { done: number; total: number }) => (total ? Math.floor((done / total) * 100) : 0)
