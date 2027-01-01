/** The mails about new plans. */
import crypto from "crypto"
import { escapeMarkdown as md, renderMarkdownEmail } from "../email-templates"
import { pick, type Words } from "../i18n/translate"
import { sendNotificationEmail } from "../mailer"
import { getPrismaClient } from "../prisma"
import { RETENTION } from "../retention"
import type { UiLanguage } from "../ui-language-detect"

const site = (process.env.NEXT_PUBLIC_URL || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000")).replace(/\/$/, "")

export const newToken = () => crypto.randomBytes(32).toString("base64url")
export const hashToken = (token: string) => crypto.createHash("sha256").update(token).digest("hex")
export const isToken = (value: unknown): value is string => typeof value === "string" && /^[A-Za-z0-9_-]{16,128}$/.test(value)
const pageUrl = (action: "confirm" | "unsubscribe", token: string) => `${site}/plan-notice?action=${action}&token=${encodeURIComponent(token)}`

export const table = () => (getPrismaClient() as unknown as Record<string, any> | null)?.planNotice ?? null

export const sendConfirmation = (to: string, token: string, language: UiLanguage) => {
  const say = <T,>(words: Words<T>) => pick(words, language)
  const link = pageUrl("confirm", token)
  const days = RETENTION.unconfirmedNewsletterDays
  return sendNotificationEmail({
    about: "needed",
    to,
    subject: say({ en: "Shall we tell you when paid plans start?", de: "Sollen wir dir Bescheid sagen, wenn die Bezahlpläne starten?" }),
    preview: say({ en: `Confirm here: ${link}`, de: `Hier bestätigen: ${link}` }),
    html: renderMarkdownEmail({
      language,
      title: say({ en: "One click, then we know it is you", de: "Ein Klick, dann wissen wir, dass du es bist" }),
      markdown: `${say({
        en: `Someone entered **${md(to)}** to hear when paid plans of VectoBeat can be bought. If that was you, please confirm it. You then get one single mail, and we delete the address.`,
        de: `Jemand hat **${md(to)}** eingetragen, um zu erfahren, wann es die Bezahlpläne von VectoBeat zu kaufen gibt. Wenn du das warst, bestätige es bitte. Du bekommst dann eine einzige Mail, und wir löschen die Adresse.`,
      })}

${say({
  en: `That was not you? Then you can ignore this mail. Without your confirmation we delete the address after ${days} days.`,
  de: `Das warst du nicht? Dann kannst du diese Mail ignorieren. Ohne deine Bestätigung löschen wir die Adresse nach ${days} Tagen.`,
})}

${say({ en: "The button does not work? Then open this link:", de: "Der Knopf geht nicht? Dann öffne diesen Link:" })}
${link}
`,
      button: { label: say({ en: "Yes, tell me", de: "Ja, sagt mir Bescheid" }), url: link },
      footer: say({ en: "VectoBeat is a project of UplyTech.", de: "VectoBeat ist ein Projekt von UplyTech." }),
    }),
  })
}

export const sendStart = (to: string, token: string, language: UiLanguage) => {
  const say = <T,>(words: Words<T>) => pick(words, language)
  return sendNotificationEmail({
    about: "asked",
    to,
    subject: say({ en: "Paid plans have started", de: "Die Bezahlpläne sind da" }),
    preview: say({ en: "You asked us to tell you.", de: "Du wolltest, dass wir Bescheid sagen." }),
    html: renderMarkdownEmail({
      language,
      title: say({ en: "Paid plans have started", de: "Die Bezahlpläne sind da" }),
      markdown: `${say({
        en: "You asked us to tell you: Starter and Pro can now be bought. You see what each plan contains and costs on the pricing page.",
        de: "Du wolltest, dass wir Bescheid sagen: Starter und Pro gibt es jetzt zu kaufen. Was jeder Plan enthält und kostet, siehst du auf der Preisseite.",
      })}

${say({ en: "This is the only mail about it. We are deleting your address from this list now.", de: "Das ist die einzige Mail dazu. Wir löschen deine Adresse jetzt aus dieser Liste." })} [${say({ en: "Unsubscribe", de: "Abmelden" })}](${pageUrl("unsubscribe", token)})
`,
      button: { label: say({ en: "See the plans", de: "Pläne ansehen" }), url: `${site}/pricing` },
      footer: say({ en: "VectoBeat is a project of UplyTech.", de: "VectoBeat ist ein Projekt von UplyTech." }),
    }),
    headers: { "List-Unsubscribe": `<${site}/api/plan-notice/unsubscribe?token=${encodeURIComponent(token)}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
  })
}
