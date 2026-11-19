import { sendNotificationEmail } from "@/lib/mailer"
import { escapeMarkdown as md, renderMarkdownEmail } from "@/lib/email-templates"
import { listConfirmedNewsletterSubscribers, newsletterOneClickUrl, newsletterUnsubscribeUrl } from "@/lib/newsletter"

const appUrl =
  process.env.NEXT_PUBLIC_URL ||
  (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000")
const normalizedAppUrl = appUrl.replace(/\/$/, "")

export const sendWelcomeEmail = async ({
  to,
  name,
}: {
  to: string
  name: string
}) => {
  const markdown = `
**Welcome aboard, ${md(name)}!**

You now have access to:

- **Control Panel:** configure VectoBeat across every guild you manage.
- **Support Desk:** open incidents, attach diagnostics, and follow real-time replies.
- **Automation Library:** prebuilt flows for onboarding, escalations, and monetization.

Need inspiration? Visit our [blog](${normalizedAppUrl}/blog) to explore real-world playbooks.

If you ever get stuck, reply to this email or ping us from the Support Desk—we're online every day.
`

  const html = renderMarkdownEmail({
    title: "Welcome to VectoBeat",
    intro: "We're excited to help you automate community ops with confidence.",
    markdown,
  })

  return sendNotificationEmail({
    to,
    subject: "You’re in! Explore your new VectoBeat workspace",
    preview: "A quick tour of what you can do on day one.",
    html,
  })
}

export const sendSecurityAlertEmail = async ({
  to,
  location,
  ipAddress,
  userAgent,
}: {
  to: string
  location?: string | null
  ipAddress?: string | null
  userAgent?: string | null
}) => {
  const markdown = `
A new login was detected on your account.

| Detail | Value |
| --- | --- |
| Location | ${md(location || "Unknown")} |
| IP Address | ${md(ipAddress || "Unknown")} |
| Device | ${md(userAgent || "Unavailable")} |

If this was you, no further action is required. Otherwise, revoke the session immediately from **Account → Security** and reset your Discord password.
`

  const html = renderMarkdownEmail({
    title: "New VectoBeat login detected",
    markdown,
  })

  return sendNotificationEmail({
    to,
    subject: "Security alert: new login detected",
    preview: "We spotted a new login on your VectoBeat account.",
    html,
  })
}

/**
 * Two-factor alerts to the account owner (R7-1, R7-4): the backoff lock
 * started, the hard lock was reached, or staff lifted the locks.
 */
export const sendTwoFactorAlertEmail = async ({
  to,
  kind,
}: {
  to: string
  kind: "backoff" | "hard-lock" | "staff-unlock"
}) => {
  const texts = {
    backoff: {
      subject: "Security alert: repeated wrong 2FA codes",
      title: "Repeated wrong two-factor codes",
      body: "Someone entered several wrong two-factor codes for your VectoBeat account. New sign-ins are paused for a while after each further wrong code. This usually means someone else has your Discord login.",
    },
    "hard-lock": {
      subject: "Security alert: 2FA sign-in blocked",
      title: "Two-factor sign-in blocked",
      body: "After 100 wrong two-factor codes in a row, new sign-ins with a code are blocked. Enter a valid code on a device that is still signed in, or contact support to unlock the account.",
    },
    "staff-unlock": {
      subject: "Security notice: 2FA lock lifted by support",
      title: "Two-factor lock lifted by support",
      body: "Our support team lifted the two-factor lock of your VectoBeat account. If you did not ask for this, contact support right away.",
    },
  }[kind]
  const markdown = `
${md(texts.body)}

If this was not you, change your Discord password, end unknown sessions under **Account → Security**, and keep your authenticator app safe.
`
  return sendNotificationEmail({
    to,
    subject: texts.subject,
    preview: texts.title,
    html: renderMarkdownEmail({ title: texts.title, markdown }),
  })
}

type TicketEvent = "created" | "response" | "status"

export const sendTicketEventEmail = async ({
  to,
  customerName,
  ticketId,
  subject,
  status,
  event,
  responder,
  messagePreview,
}: {
  to: string
  customerName: string
  ticketId: string
  subject?: string | null
  status: string
  event: TicketEvent
  responder?: string | null
  messagePreview?: string | null
}) => {
  const ticketUrl = `${normalizedAppUrl}/support-desk`
  // Name, subject, reply text and status come from users: plain text only.
  const normalizedSubject = md(subject || "Support Ticket")
  const safeName = md(customerName)
  const safeTicketId = md(ticketId)
  const safeStatus = md(status)

  let heading: string
  let markdown: string
  let preview: string

  if (event === "created") {
    heading = "We received your ticket"
    markdown = `
**Thanks for reaching out, ${safeName}!**

Your ticket **${normalizedSubject}** (${safeTicketId}) is now open. A specialist will respond shortly.

You can attach additional context anytime from the Support Desk:
${ticketUrl}
`
    preview = "Ticket received—our team will respond shortly."
  } else if (event === "response") {
    heading = responder ? `${responder} replied to your ticket` : "New reply on your ticket"
    markdown = `
**${md(heading)}**

> ${md(messagePreview || "The latest reply is available in your Support Desk inbox.")}

Check the full conversation, upload more evidence, or close the request when you're satisfied:
${ticketUrl}
`
    preview = "Someone replied to your VectoBeat ticket."
  } else {
    heading = `Ticket status updated: ${status}`
    markdown = `
Your ticket **${normalizedSubject}** (${safeTicketId}) is now marked as **${safeStatus}**.

Visit the Support Desk if you'd like to reopen the conversation or add final notes:
${ticketUrl}
`
    preview = `Ticket status changed to ${status}.`
  }

  const html = renderMarkdownEmail({
    title: heading,
    markdown,
  })

  return sendNotificationEmail({
    to,
    subject: `[VectoBeat Support] ${subject || "Support Ticket"}`,
    preview,
    html,
  })
}

const summarizeMarkdown = (markdown: string) =>
  markdown
    .replace(/```[\s\S]*?```/g, "")
    .replace(/[_>*`#-]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 140)

export const sendNewsletterEmail = async ({
  to,
  subject,
  markdown,
  sample = false,
  unsubscribeToken,
}: {
  to: string
  subject: string
  markdown: string
  sample?: boolean
  /** Required for subscriber mails; samples to staff have none. */
  unsubscribeToken?: string | null
}) => {
  const preview = summarizeMarkdown(markdown)
  const unsubscribeLine = unsubscribeToken
    ? `Unsubscribe / Abmelden: ${newsletterUnsubscribeUrl(unsubscribeToken)}`
    : "Sample: subscribers see their personal unsubscribe link here."
  const html = renderMarkdownEmail({
    title: subject,
    intro: sample ? "Sample preview — this copy is what subscribers will receive." : undefined,
    markdown: `${markdown}\n\n---\n\n${unsubscribeLine}\n`,
    footer:
      "You are receiving this because you confirmed your sign-up for the VectoBeat newsletter. Du erhältst diese Mail, weil du den VectoBeat-Newsletter bestätigt hast.",
  })

  return sendNotificationEmail({
    to,
    subject: sample ? `[Sample] ${subject}` : subject,
    preview,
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

export const sendContactReplyEmail = async ({
  to,
  name,
  subject,
  message,
}: {
  to: string
  name: string
  subject?: string | null
  message: string
}) => {
  const normalizedSubject = subject?.trim() || "Your VectoBeat message"
  const markdown = `
Hi ${md(name || "there")},

You contacted VectoBeat and we’ve replied below:

---
${message}
---

You can reply directly to this email if you have more details to share.
`

  const html = renderMarkdownEmail({
    title: normalizedSubject,
    intro: "Our team has responded to your message.",
    markdown,
  })

  return sendNotificationEmail({
    to,
    subject: `[VectoBeat] ${normalizedSubject}`,
    preview: message.slice(0, 140),
    html,
  })
}

export const sendBlogPostAnnouncement = async ({
  postTitle,
  slug,
  excerpt,
}: {
  postTitle: string
  slug: string
  excerpt?: string | null
}) => {
  const subscribers = await listConfirmedNewsletterSubscribers()
  if (!subscribers.length) return { delivered: 0, targeted: 0 }

  const postUrl = `${normalizedAppUrl}/blog/${slug}`
  const subject = `New on VectoBeat: ${postTitle}`
  const markdown = `
**${md(postTitle)}**

${md(excerpt || "We just published a fresh update on our blog.")}

Read the full post:
${postUrl}
`

  let delivered = 0
  for (const subscriber of subscribers) {
    const result = await sendNewsletterEmail({
      to: subscriber.email,
      subject,
      markdown,
      unsubscribeToken: subscriber.unsubscribeToken,
    })
    if (result.delivered) {
      delivered++
    }
  }

  return { delivered, targeted: subscribers.length }
}
