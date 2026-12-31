/**
 * Review L5: the newsletter box speaks German and English, with the same
 * keys in both, du-form in German, and the privacy link per language.
 */
import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { NEWSLETTER_COPY } from "@/lib/newsletter-copy"
import { NewsletterSignup } from "@/components/newsletter-signup"

test("DE and EN have the same keys and no empty text", () => {
  assert.deepEqual(Object.keys(NEWSLETTER_COPY.de).sort(), Object.keys(NEWSLETTER_COPY.en).sort())
  for (const lang of ["de", "en"] as const) {
    for (const [key, value] of Object.entries(NEWSLETTER_COPY[lang])) {
      if (key === "noteAfter") continue
      assert.ok(value.trim().length > 0, `${lang}.${key}`)
    }
  }
  assert.match(NEWSLETTER_COPY.de.success, /\bdir\b/)
  assert.doesNotMatch(Object.values(NEWSLETTER_COPY.de).join(" "), /\b(Sie|Ihnen|Ihr)\b/)
})

test("the box renders German by default with labelled fields and the privacy link", () => {
  const html = renderToStaticMarkup(createElement(NewsletterSignup))
  assert.match(html, /lang="de"/)
  assert.match(html, /Neues von VectoBeat per Mail/)
  assert.match(html, /aria-label="E-Mail-Adresse"/)
  assert.match(html, /href="\/privacy#emails"/)
})

test("no hard-coded English text is left in the component", () => {
  const source = fs.readFileSync(path.join(__dirname, "..", "components", "newsletter-signup.tsx"), "utf8")
  assert.doesNotMatch(source, /Stay in Sync|Unable to subscribe|We send a confirmation mail/)
})
