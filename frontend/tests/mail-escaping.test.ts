/**
 * HTML mails never render what a user typed: the Success-Pod mail escapes
 * every field, markdown mails escape interpolated values, raw HTML inside
 * markdown is printed as text, and only http(s)/mailto links survive.
 */
import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import { escapeHtml, escapeMarkdown, renderMarkdownEmail } from "@/lib/email-templates"
import { notifySuccessPodEmail } from "@/app/api/success-pod/route"

const PAYLOAD = `<img src=x onerror="alert(1)">`
const LINK = "[Reset password](https://evil.example/reset)"

// Only the content of the mail, not the frame around it (logo, links).
const body = (html: string) => {
  const start = html.indexOf("<!-- content -->")
  assert.ok(start > 0, "content not found")
  return html.slice(start, html.indexOf("<!-- /content -->", start))
}

test("escapeHtml covers all five characters", () => {
  assert.equal(escapeHtml(`<a href="x" title='y'>&</a>`), "&lt;a href=&quot;x&quot; title=&#39;y&#39;&gt;&amp;&lt;/a&gt;")
})

test("the success pod mail escapes guild name, id, tier, contact and summary", async () => {
  let sent = ""
  await notifySuccessPodEmail(
    {
      guildId: `g${PAYLOAD}`,
      tier: `enterprise${PAYLOAD}` as never,
      contact: null,
      summary: `line one\n${PAYLOAD}`,
    } as never,
    { guildName: `Guild${PAYLOAD}`, contact: `me${PAYLOAD}` },
    (async (payload: { html: string }) => {
      sent = payload.html
      return { delivered: true }
    }) as never,
  )
  assert.ok(sent.length > 0)
  assert.ok(!sent.includes("<img src=x"), sent)
  assert.equal(body(sent).match(/&lt;img src=x onerror=&quot;alert\(1\)&quot;&gt;/g)?.length, 5)
  assert.ok(sent.includes("line one<br/>"), "line breaks are still kept")
})

test("markdown mails print raw HTML as text and drop unsafe links", () => {
  const html = body(renderMarkdownEmail({ title: "t", markdown: `${PAYLOAD}\n\n<script>alert(1)</script>\n\n[x](javascript:alert(1))` }))
  assert.ok(!html.includes("<img"))
  assert.ok(!html.includes("<script"))
  assert.ok(!html.includes("javascript:"))
})

test("an escaped value cannot add links, images or formatting", () => {
  const html = body(
    renderMarkdownEmail({
      title: "t",
      markdown: `Hi ${escapeMarkdown(`${LINK} ![i](https://evil.example/i.png) **bold** https://evil.example a@evil.example\n> quote`)}`,
    }),
  )
  assert.ok(!html.includes("evil.example/reset\""), "no link from user text")
  assert.ok(!/<a [^>]*evil/.test(html), html)
  assert.ok(!html.includes("<img"))
  assert.ok(!html.includes("<strong>bold"))
  assert.ok(!html.includes("<blockquote"))
  assert.ok(html.includes("[Reset password]"), "the text itself is still shown")
})

test("ticket, welcome, security, contact, blog and token mails escape user values", async (t) => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const mailer = require("@/lib/mailer") as Record<string, unknown>
  const newsletter = require("@/lib/newsletter") as Record<string, unknown>
  const mails = require("@/lib/email-notifications") as typeof import("@/lib/email-notifications")
  /* eslint-enable @typescript-eslint/no-require-imports */
  const original = { send: mailer.sendNotificationEmail, list: newsletter.listConfirmedNewsletterSubscribers }
  t.after(() => {
    mailer.sendNotificationEmail = original.send
    newsletter.listConfirmedNewsletterSubscribers = original.list
  })
  const sent: string[] = []
  mailer.sendNotificationEmail = async ({ html }: { html: string }) => {
    sent.push(html)
    return { delivered: true }
  }
  newsletter.listConfirmedNewsletterSubscribers = async () => [{ email: "", name: null, unsubscribeToken: "a".repeat(24) }]

  const bad = `${PAYLOAD} ${LINK}`
  const to = "a@example.org"
  for (const language of ["en", "de"] as const) {
    await mails.sendWelcomeEmail({ to, name: bad, language })
    await mails.sendSecurityAlertEmail({ to, location: bad, ipAddress: bad, userAgent: bad, language })
    for (const event of ["created", "response", "status"] as const) {
      await mails.sendTicketEventEmail({ to, customerName: bad, ticketId: bad, subject: bad, status: bad, event, responder: bad, messagePreview: bad, language })
    }
    await mails.sendContactReplyEmail({ to, name: bad, subject: bad, message: "Hello", language })
    sent.push(mails.apiTokenMail({ event: "revoked", label: bad, language }).html)
  }
  const news = [{ title: bad, slug: "post", excerpt: bad }]
  await mails.sendWeeklyArticles({ en: news, de: news })
  await mails.sendWeeklyArticles({ en: [...news, ...news], de: [...news, ...news] })

  assert.equal(sent.length, 16)
  for (const html of sent) {
    assert.ok(!html.includes("<img src=x"), html)
    assert.ok(!/<a [^>]*evil/.test(html), html)
    assert.ok(html.includes("&lt;img src=x"), "the text itself is still shown")
  }
})

test("no route builds HTML mails by hand", () => {
  for (const file of ["app/api/success-pod/route.ts", "app/api/concierge/route.ts", "app/api/control-panel/api-tokens/route.ts", "app/api/account/notifications/route.ts"]) {
    assert.doesNotMatch(fs.readFileSync(file, "utf8"), /`[^`]*<(p|strong|td|table)\b[^`]*`/, file)
  }
})
