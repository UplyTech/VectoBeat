import { recipientLanguage } from "../email-language"
import { escapeMarkdown as md, renderMarkdownEmail } from "../email-templates"
import { getStoredUserProfile } from "../db"
import { pick, type Words } from "../i18n/translate"
import { sendNotificationEmail } from "../mailer"
import { community, type Db } from "./core"

const site = (process.env.NEXT_PUBLIC_URL || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000")).replace(/\/$/, "")

type Kind = "replies" | "ideas"
type Deps = { send?: typeof sendNotificationEmail; address?: (_id: string) => Promise<string | null>; language?: typeof recipientLanguage }

const storedAddress = async (discordId: string) => (await getStoredUserProfile(discordId).catch(() => null))?.email ?? null

export const buildCommunityMail = (kind: Kind, token: string, language: Parameters<typeof pick>[1], content: { subject: Words; title: Words; markdown: Words; button: Words; path: string }) => {
  const say = (words: Words) => pick(words, language)
  const stop = `${site}/community/mails?kind=${kind}&token=${encodeURIComponent(token)}`
  return {
    subject: say(content.subject),
    preview: say(content.title),
    html: renderMarkdownEmail({
      language,
      title: say(content.title),
      markdown: `${say(content.markdown)}\n\n${say({ en: "You asked for this mail on our website.", de: "Du hast diese Mail auf unserer Website eingeschaltet." })} [${say({ en: "Switch it off", de: "Abbestellen" })}](${stop})\n`,
      button: { label: say(content.button), url: `${site}${content.path}` },
      footer: say({ en: "VectoBeat is a project of UplyTech.", de: "VectoBeat ist ein Projekt von UplyTech." }),
    }),
    headers: { "List-Unsubscribe": `<${site}/api/community/mails?kind=${kind}&token=${encodeURIComponent(token)}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
  }
}

/** Sends only to people who have switched this kind of mail on. */
const mail = async (discordId: string, kind: Kind, content: Parameters<typeof buildCommunityMail>[3], db: Db, deps: Deps) => {
  const member = await db.communityMember.findUnique({ where: { discordId } })
  if (!(kind === "replies" ? member?.mailReplies : member?.mailIdeas) || !member.mailToken) return false
  const to = await (deps.address ?? storedAddress)(discordId)
  if (!to) return false
  const language = await (deps.language ?? recipientLanguage)({ discordId, email: to })
  return (await (deps.send ?? sendNotificationEmail)({ about: "asked", to, ...buildCommunityMail(kind, member.mailToken, language, content) })).delivered
}

export const mailReply = (discordId: string, reply: { title: string; path: string; name: string | null; body: string }, db: Db = community(), deps: Deps = {}) => {
  const quote = reply.body.length > 400 ? `${reply.body.slice(0, 400)} …` : reply.body
  return mail(discordId, "replies", {
    path: reply.path,
    subject: { en: `New answer: ${reply.title}`, de: `Neue Antwort: ${reply.title}` },
    title: { en: "Somebody has answered you", de: "Dir hat jemand geantwortet" },
    markdown: {
      en: `${reply.name ? md(reply.name) : "Somebody on our Discord server"} wrote about **${md(reply.title)}**:\n\n> ${md(quote)}`,
      de: `${reply.name ? md(reply.name) : "Jemand auf unserem Discord-Server"} schreibt zu **${md(reply.title)}**:\n\n> ${md(quote)}`,
    },
    button: { en: "Read the answer", de: "Antwort lesen" },
  }, db, deps)
}

export const mailIdeaDone = (discordId: string, idea: { title: string; reason: string }, db: Db = community(), deps: Deps = {}) =>
  mail(discordId, "ideas", {
    path: "/ideas#done",
    subject: { en: `Your idea is done: ${idea.title}`, de: `Deine Idee ist fertig: ${idea.title}` },
    title: { en: "Your idea is done", de: "Deine Idee ist fertig" },
    markdown: {
      en: `You wanted **${md(idea.title)}**. It is there now.${idea.reason ? `\n\n> ${md(idea.reason)}` : ""}`,
      de: `Du wolltest **${md(idea.title)}**. Jetzt gibt es das.${idea.reason ? `\n\n> ${md(idea.reason)}` : ""}`,
    },
    button: { en: "See the idea", de: "Idee ansehen" },
  }, db, deps)

/** The link in a mail switches off this one kind. */
export const stopMails = async (token: unknown, kind: unknown, db: Db = community()) => {
  if (typeof token !== "string" || !/^[\w-]{16,64}$/.test(token) || (kind !== "replies" && kind !== "ideas")) return false
  const { count } = await db.communityMember.updateMany({ where: { mailToken: token }, data: kind === "replies" ? { mailReplies: null } : { mailIdeas: null } })
  return count > 0
}
