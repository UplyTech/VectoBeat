/** The newsletter and the articles of a week. */
import type { MailTopic } from "@/lib/mail-consent"
import { sendNotificationEmail } from "@/lib/mailer"
import { escapeMarkdown as md, renderMarkdownEmail } from "@/lib/email-templates"
import { recipientLanguage } from "@/lib/email-language"
import { listConfirmedNewsletterSubscribers, newsletterOneClickUrl, newsletterUnsubscribeUrl } from "@/lib/newsletter"
import type { UiLanguage } from "@/lib/ui-language-detect"
import { speaker, normalizedAppUrl } from "./common"

const summarizeMarkdown = (markdown: string) =>
  markdown
    .replace(/```[\s\S]*?```/g, "")
    .replace(/[_>*`#-]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 140)

/** Subject and text are written by staff; only the frame follows the language of the subscriber. */
export const sendNewsletterEmail = async ({
  to,
  subject,
  markdown,
  sample = false,
  unsubscribeToken,
  language,
  topic = "releaseNotes",
  askedAt,
}: {
  to: string
  subject: string
  markdown: string
  sample?: boolean
  /** Which switch in the account it belongs to. */
  topic?: MailTopic
  /** When the reader confirmed the newsletter. */
  askedAt?: Date | null
  /** Required for subscriber mails; samples to staff have none. */
  unsubscribeToken?: string | null
  language: UiLanguage
}) => {
  const say = speaker(language)
  const unsubscribeLine = unsubscribeToken
    ? `[${say({ en: "Unsubscribe", de: "Abmelden" })}](${newsletterUnsubscribeUrl(unsubscribeToken)})`
    : say({ en: "Subscribers find their personal link to unsubscribe here.", de: "Hier steht bei Abonnenten der persönliche Link zum Abmelden." })
  const html = renderMarkdownEmail({
    language,
    title: subject,
    intro: sample ? say({ en: "This is a sample. Subscribers get the same mail.", de: "Das ist eine Probe. Abonnenten bekommen dieselbe Mail." }) : undefined,
    markdown: `${markdown}\n\n---\n\n${unsubscribeLine}\n`,
    footer: say({
      en: "You get this mail because you confirmed the VectoBeat newsletter.",
      de: "Du bekommst diese Mail, weil du den VectoBeat-Newsletter bestätigt hast.",
    }),
  })

  return sendNotificationEmail({
    about: sample ? "needed" : topic,
    askedAt,
    to,
    subject: sample ? say({ en: `Sample: ${subject}`, de: `Probe: ${subject}` }) : subject,
    preview: summarizeMarkdown(markdown),
    html,
    ...(unsubscribeToken
      ? {
          headers: {
            "List-Unsubscribe": `<${newsletterOneClickUrl(unsubscribeToken)}>`,
            "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
          },
        }
      : {}),
  })
}

type NewArticle = { slug: string; title: string; excerpt: string }

/** Once a week: what is new in the blog, in the language of each reader. Returns the German subject for the log. */
export const sendWeeklyArticles = async (articles: { en: NewArticle[]; de: NewArticle[] }) => {
  const mail = (language: UiLanguage) => {
    const say = speaker(language)
    const list = language === "de" ? articles.de : articles.en
    const [{ title }, ...more] = list
    return {
      subject: more.length
        ? say({ en: `New on the blog: ${title}, and ${more.length} more`, de: `Neu im Blog: ${title} und ${more.length} mehr` })
        : say({ en: `New on the blog: ${title}`, de: `Neu im Blog: ${title}` }),
      markdown: list.map((article) => `**[${md(article.title)}](${normalizedAppUrl}/blog/${encodeURIComponent(article.slug)})**\n\n${md(article.excerpt)}`).join("\n\n"),
    }
  }
  const subscribers = await listConfirmedNewsletterSubscribers()
  let delivered = 0
  for (const subscriber of subscribers) {
    const language = await recipientLanguage({ email: subscriber.email })
    const result = await sendNewsletterEmail({ to: subscriber.email, ...mail(language), unsubscribeToken: subscriber.unsubscribeToken, askedAt: subscriber.confirmedAt, language })
    if (result.delivered) delivered++
  }
  return { subject: mail("de").subject, delivered, targeted: subscribers.length }
}
