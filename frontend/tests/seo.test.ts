import { test } from "node:test"
import assert from "node:assert/strict"
import { NextRequest } from "next/server"
import robots from "../app/robots"
import { LANGUAGE_CODES } from "../lib/i18n/languages"
import { breadcrumbs, jsonLd } from "../lib/json-ld"
import { languageOfLink } from "../lib/language-address"
import { buildPageMetadata, siteUrl } from "../lib/seo"
import { proxy } from "../proxy"

const base = { title: "Features | VectoBeat", description: "Text", path: "/features" }

test("a page names its own address and those of all other languages", () => {
  const german = buildPageMetadata({ ...base, language: "de" }).alternates
  assert.equal(german?.canonical, `${siteUrl}/features?lang=de`)
  assert.deepEqual(german?.languages, { en: `${siteUrl}/features`, de: `${siteUrl}/features?lang=de`, "x-default": `${siteUrl}/features` })
  assert.equal(buildPageMetadata({ ...base, language: "en" }).alternates?.canonical, `${siteUrl}/features`)
})

test("a language joins the list as soon as it is online", () => {
  LANGUAGE_CODES.push("fr")
  try {
    assert.equal((buildPageMetadata({ ...base, language: "en" }).alternates?.languages as Record<string, string>).fr, `${siteUrl}/features?lang=fr`)
  } finally {
    LANGUAGE_CODES.pop()
  }
})

test("hidden pages and texts of members offer no other languages", () => {
  for (const extra of [{ noindex: true }, { oneLanguage: true }]) {
    const { canonical, languages } = buildPageMetadata({ ...base, language: "de", ...extra }).alternates ?? {}
    assert.deepEqual([canonical, languages], [`${siteUrl}/features`, undefined])
  }
})

test("only real languages count, and legal pages keep their own rule", () => {
  assert.equal(languageOfLink("/features", "de"), "de")
  for (const wrong of ["", null, "xx", "toString", "DE;x"]) assert.equal(languageOfLink("/features", wrong), null)
  for (const path of ["/privacy", "/terms", "/api/health", "/vertraege-kuendigen/bestaetigen"]) assert.equal(languageOfLink(path, "de"), null)
})

test("a link with a language opens the page in it, but a choice made before goes first", async () => {
  const open = (address: string, cookie?: string) => proxy(new NextRequest(`https://example.test${address}`, { headers: cookie ? { cookie } : {} }))
  const first = await open("/features?lang=de")
  assert.equal(first.cookies.get("preferred_language")?.value, "de")
  assert.match(first.headers.get("x-middleware-request-cookie") ?? "", /preferred_language=de/)
  assert.equal((await open("/features?lang=de", "preferred_language=en")).cookies.get("preferred_language"), undefined)
  assert.equal((await open("/features")).cookies.get("preferred_language"), undefined)
})

test("crawlers may load the pictures of link previews", () => {
  const { rules } = robots()
  assert.ok(!Array.isArray(rules) && rules.allow?.includes("/api/share-picture"))
})

test("structured data cannot close its script tag", () => {
  assert.ok(!jsonLd({ name: "</script><b>" }).__html.includes("<"))
  assert.deepEqual(breadcrumbs("de", [["VectoBeat", "/"], ["Funktionen", "/features"]]).itemListElement.map((step) => step.item), [`${siteUrl}/?lang=de`, `${siteUrl}/features?lang=de`])
})
