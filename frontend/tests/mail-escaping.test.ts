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

// Only the rendered markdown box, not the template around it (logo image etc.).
const body = (html: string) => {
  const start = html.indexOf("box-shadow:0 10px 30px rgba(148,163,184,0.25);\">")
  assert.ok(start > 0, "content box not found")
  return html.slice(start, html.indexOf("</div>", start))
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
  assert.ok(!sent.includes("<img"), sent)
  assert.equal(sent.match(/&lt;img src=x onerror=&quot;alert\(1\)&quot;&gt;/g)?.length, 5)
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

test("ticket, welcome, security and contact mails escape user values", () => {
  const source = fs.readFileSync("lib/email-notifications.ts", "utf8")
  for (const value of ["name", "location", "ipAddress", "userAgent", "messagePreview", "postTitle", "excerpt"]) {
    assert.match(source, new RegExp(`md\\(${value}`), `${value} is interpolated without escapeMarkdown`)
  }
  assert.match(source, /normalizedSubject = md\(/)
})

test("routes that build HTML mails by hand escape interpolated values", () => {
  for (const file of ["app/api/success-pod/route.ts", "app/api/concierge/route.ts", "app/api/control-panel/api-tokens/route.ts"]) {
    const source = fs.readFileSync(file, "utf8")
    const templates = source.match(/`[^`]*<(p|strong|td)[^`]*`/g) ?? []
    for (const template of templates) {
      for (const expr of template.match(/\$\{[^}]+\}/g) ?? []) {
        const allowed = /escapeHtml\(|\?\? "pending"|\$\{hours\}|\$\{slaMinutes\}|normalizedAppUrl|summaryRows|leakDetected|\$\{action\}/.test(expr)
        assert.ok(allowed, `${file}: unescaped ${expr}`)
      }
    }
  }
})
