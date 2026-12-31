import {
  BadgeCheck, Bug, Cable, Building2, CircleCheckBig, FlaskConical, Gavel, GitPullRequest, KeyRound, Languages, LifeBuoy, Mail, MessagesSquare, Network, Newspaper, Power, Puzzle, ScrollText, Send, Server, ShieldCheck, SlidersHorizontal, Sparkles, Users, type LucideIcon,
} from "lucide-react"
import type { Words } from "@/lib/i18n/translate"
import type { TeamArea } from "@/lib/team/roles"

export type AreaInfo = { id: TeamArea; label: Words; intro: Words; Icon: LucideIcon }

/** The sidebar of the team, in its order. Who sees what is decided in lib/team/roles.ts. */
export const AREA_GROUPS: Array<{ label: Words; areas: AreaInfo[] }> = [
  {
    label: { en: "Team", de: "Team" },
    areas: [
      { id: "today", label: { en: "Today", de: "Heute" }, intro: { en: "What waits for somebody.", de: "Was auf jemanden wartet." }, Icon: CircleCheckBig },
      { id: "tickets", label: { en: "Tickets", de: "Tickets" }, intro: { en: "Everything people ask us, whichever way they write.", de: "Alles, was Leute uns fragen, egal auf welchem Weg." }, Icon: LifeBuoy },
      { id: "mail", label: { en: "Mail", de: "E-Mail" }, intro: { en: "What arrives at the support address.", de: "Was an der Support-Adresse ankommt." }, Icon: Mail },
      { id: "errors", label: { en: "Errors", de: "Fehler" }, intro: { en: "What breaks on the website and in the bot, most recent first.", de: "Was auf der Website und im Bot kaputtgeht, das Neueste zuerst." }, Icon: Bug },
      { id: "github", label: { en: "GitHub", de: "GitHub" }, intro: { en: "Open tasks and changes to the code.", de: "Offene Aufgaben und Änderungen am Code." }, Icon: GitPullRequest },
      { id: "people", label: { en: "People and servers", de: "Nutzer und Server" }, intro: { en: "Find an account or a server, with plan, role and sign-ins.", de: "Ein Konto oder einen Server finden, mit Plan, Rolle und Anmeldungen." }, Icon: Users },
      { id: "translations", label: { en: "Translations", de: "Übersetzungen" }, intro: { en: "How far each language is, and what volunteers suggest.", de: "Wie weit jede Sprache ist und was Freiwillige vorschlagen." }, Icon: Languages },
    ],
  },
  {
    label: { en: "Community", de: "Community" },
    areas: [
      { id: "forum", label: { en: "Forum", de: "Forum" }, intro: { en: "Questions, answers and what happened there last.", de: "Fragen, Antworten und was dort zuletzt passiert ist." }, Icon: MessagesSquare },
      { id: "testers", label: { en: "Testers", de: "Tester" }, intro: { en: "Who tries new things first. Whoever is in has Pro on their server.", de: "Wer Neues zuerst probiert. Wer dabei ist, hat auf seinem Server Pro." }, Icon: FlaskConical },
      { id: "appeals", label: { en: "Bans", de: "Sperren" }, intro: { en: "Who is banned, and who objects to it.", de: "Wer gesperrt ist und wer sich dagegen wehrt." }, Icon: Gavel },
      { id: "blog", label: { en: "Blog", de: "Blog" }, intro: { en: "When which article comes out, and articles of your own.", de: "Wann welcher Artikel erscheint, und eigene Artikel." }, Icon: Newspaper },
      { id: "newsletter", label: { en: "Newsletter", de: "Newsletter" }, intro: { en: "Write to everybody who has signed up.", de: "Allen schreiben, die sich eingetragen haben." }, Icon: Send },
    ],
  },
  {
    label: { en: "Customers", de: "Kunden" },
    areas: [
      { id: "plans", label: { en: "Plans and invoices", de: "Pläne und Rechnungen" }, intro: { en: "Which server has which plan, and what is due.", de: "Welcher Server welchen Plan hat und was fällig ist." }, Icon: BadgeCheck },
      { id: "enterprise", label: { en: "Enterprise", de: "Enterprise" }, intro: { en: "Own address, own look and own sign-in for a server.", de: "Eigene Adresse, eigenes Aussehen und eigene Anmeldung für einen Server." }, Icon: Building2 },
      { id: "privacy", label: { en: "Data requests", de: "Datenauskünfte" }, intro: { en: "Who has downloaded their data.", de: "Wer seine Daten heruntergeladen hat." }, Icon: ShieldCheck },
    ],
  },
  {
    label: { en: "Bot", de: "Bot" },
    areas: [
      { id: "bot", label: { en: "Start and stop", de: "Starten und anhalten" }, intro: { en: "Restart the bot or load it afresh.", de: "Den Bot neu starten oder neu laden." }, Icon: Power },
      { id: "servers", label: { en: "Where the bot runs", de: "Wo der Bot läuft" }, intro: { en: "Every running copy of the bot and when it last reported.", de: "Jeder laufende Bot und wann er sich zuletzt gemeldet hat." }, Icon: Network },
      { id: "autoqueue", label: { en: "Song suggestions", de: "Liedvorschläge" }, intro: { en: "Which songs the bot plays after each other, and why.", de: "Welche Lieder der Bot hintereinander spielt und warum." }, Icon: Sparkles },
      { id: "plugins", label: { en: "Plugins", de: "Plugins" }, intro: { en: "Extensions that servers can switch on.", de: "Erweiterungen, die Server einschalten können." }, Icon: Puzzle },
    ],
  },
  {
    label: { en: "Technology", de: "Technik" },
    areas: [
      { id: "system", label: { en: "State", de: "Zustand" }, intro: { en: "Which services answer, and which versions run.", de: "Welche Dienste antworten und welche Versionen laufen." }, Icon: Server },
      { id: "uplytech", label: { en: "UplyTech", de: "UplyTech" }, intro: { en: "The connection to the UplyTech API, and what is decided there.", de: "Die Verbindung zur UplyTech API und was dort entschieden wird." }, Icon: Cable },
      { id: "logs", label: { en: "Log", de: "Protokoll" }, intro: { en: "What the team and the bot did last.", de: "Was das Team und der Bot zuletzt gemacht haben." }, Icon: ScrollText },
      { id: "settings", label: { en: "Settings", de: "Einstellungen" }, intro: { en: "Everything VectoBeat needs to run: mail, payments, music and connections.", de: "Alles, was VectoBeat zum Laufen braucht: Mail, Bezahlen, Musik und Verbindungen." }, Icon: SlidersHorizontal },
      { id: "keys", label: { en: "Keys", de: "Schlüssel" }, intro: { en: "Access between website and bot. The keys can be replaced here, but not read.", de: "Zugänge zwischen Website und Bot. Hier lassen sie sich ersetzen, aber nicht lesen." }, Icon: KeyRound },
    ],
  },
]

export const AREA_INFO = Object.fromEntries(AREA_GROUPS.flatMap((group) => group.areas.map((area) => [area.id, area]))) as Record<TeamArea, AreaInfo>
export const areaPath = (area: TeamArea) => (area === "today" ? "/control-panel/admin" : `/control-panel/admin/${area}`)
