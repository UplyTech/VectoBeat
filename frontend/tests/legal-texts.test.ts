/**
 * Issue #55: legal texts in German and English, owner decisions F1-F13.
 * No network: the Discord widget test uses a fake fetch.
 */
import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { imprint } from "@/lib/legal/imprint"
import { privacy } from "@/lib/legal/privacy"
import { terms } from "@/lib/legal/terms"
import { withdrawal } from "@/lib/legal/withdrawal"
import { technology } from "@/lib/legal/technology"
import { documentText, listOpenPlaceholders } from "@/lib/legal/types"
import { CONSUMER_CONTRACT_PHONE, PRIVACY_EMAIL, SUPPORT_EMAIL } from "@/lib/legal/company"
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime"
import Footer from "@/components/footer"
import { ownerOf } from "./sources"
import { SETS, textOf } from "./support/legal-texts"

test("German and English versions have the same sections and the same open items", () => {
  for (const [name, set] of Object.entries(SETS)) {
    assert.deepEqual(
      set.de.sections.map((section) => section.id),
      set.en.sections.map((section) => section.id),
      `${name}: section ids differ`,
    )
    assert.equal(listOpenPlaceholders(set.de).length, listOpenPlaceholders(set.en).length, `${name}: open items differ`)
  }
})

test("only the two role addresses appear, the phone number only where the law asks, no foreign domains", () => {
  for (const [name, set] of Object.entries(SETS)) {
    for (const lang of ["de", "en"] as const) {
      const text = textOf(set, lang)
      const addresses = new Set(text.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[a-z]{2,}/g) ?? [])
      for (const address of addresses) {
        assert.ok([SUPPORT_EMAIL, PRIVACY_EMAIL].includes(address), `${name}/${lang}: unexpected address ${address}`)
      }
      // H1: the phone number belongs to the withdrawal notice and the
      // provider paragraph of the terms only; strip it there, then no other
      // number may remain anywhere.
      const rest = name === "withdrawal" || name === "terms" ? text.split(CONSUMER_CONTRACT_PHONE).join("") : text
      assert.doesNotMatch(rest, /\+49|\b0\d{3,4}[ /]\d{4,}|1575/, `${name}/${lang}: phone number`)
      assert.doesNotMatch(text, /vectobeat\.com|Vercel|Hetzner|PostgreSQL|ISO[ -]?27001|24\/7/i, `${name}/${lang}: outdated claim`)
    }
  }
})

test("H1: phone number in the withdrawal notice and the pre-contract information, not in imprint, footer or contact pages", () => {
  assert.equal(CONSUMER_CONTRACT_PHONE, "+49 1575 1578216")
  const notice = (lang: "de" | "en") => documentText({ ...withdrawal[lang], sections: withdrawal[lang].sections.filter((s) => s.id === "widerrufsrecht") })
  assert.match(notice("de"), new RegExp(`Itzehoe, Deutschland, Telefon: \\${CONSUMER_CONTRACT_PHONE}, E-Mail:`))
  assert.match(notice("en"), new RegExp(`Itzehoe, Germany, phone: \\${CONSUMER_CONTRACT_PHONE}, email:`))
  // Annex 2 model form: name, address, email; no phone.
  for (const lang of ["de", "en"] as const) {
    const form = documentText({ ...withdrawal[lang], sections: withdrawal[lang].sections.filter((s) => s.id === "formular") })
    assert.ok(!form.includes(CONSUMER_CONTRACT_PHONE), `form/${lang}`)
    const provider = documentText({ ...terms[lang], sections: terms[lang].sections.filter((s) => s.id === "geltung") })
    assert.ok(provider.includes(CONSUMER_CONTRACT_PHONE), `terms § 1/${lang}`)
    assert.ok(!textOf(imprint, lang).includes("1575"), `imprint/${lang}`)
    assert.ok(!textOf(privacy, lang).includes("1575"), `privacy/${lang}`)
    assert.ok(!textOf(technology, lang).includes("1575"), `technology/${lang}`)
  }
  assert.doesNotMatch(renderToStaticMarkup(createElement(AppRouterContext.Provider, { value: {} as never }, createElement(Footer))), /1575|\+49/)
  // Only the two consumer-contract texts use the constant; no page, mail or log writes the digits.
  const roots = ["app", "components", "lib", "emails"].map((dir) => path.join(process.cwd(), dir)).filter((dir) => fs.existsSync(dir))
  const offenders: string[] = []
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) walk(full)
      else if (/\.(tsx?|mjs|js|json|md)$/.test(entry.name)) {
        const source = fs.readFileSync(full, "utf8")
        const rel = path.relative(process.cwd(), full).replace(/\\/g, "/")
        if (/1575\s?1578216/.test(source) && rel !== "lib/legal/company.ts") offenders.push(rel)
        if (source.includes("CONSUMER_CONTRACT_PHONE") && !["lib/legal/company.ts", "lib/legal/withdrawal.ts", "lib/legal/terms.ts"].includes(ownerOf(rel))) offenders.push(rel)
      }
    }
  }
  roots.forEach(walk)
  assert.deepEqual(offenders, [])
})

test("imprint names the provider address from NOTICE, the company site and the project line", () => {
  const de = textOf(imprint, "de")
  assert.match(de, /Albert-Schweitzer-Ring 42/)
  assert.match(de, /25524 Itzehoe/)
  assert.match(de, /VectoBeat ist ein Projekt von UplyTech/)
  assert.match(de, /\(https:\/\/www\.uplytech\.de\)/)
  assert.doesNotMatch(de, /\]\(https:\/\/uplytech\.de/)
  assert.match(textOf(imprint, "en"), /VectoBeat is a project of UplyTech/)
})

test("terms state the age limits, the support time and voluntary support without receipt", () => {
  const de = textOf(terms, "de")
  assert.match(de, /kostenlosen Plan dürfen Sie ab 16 Jahren/)
  assert.match(de, /Bezahlte Pläne können nur Personen ab 18 Jahren/)
  assert.match(de, /in der Regel binnen 2 Werktagen/)
  assert.match(de, /bezahlten Plänen beantworten wir zuerst/)
  assert.match(de, /Spendenquittung/)
  const en = textOf(terms, "en")
  assert.match(en, /free plan from the age of 16/)
  assert.match(en, /aged 18 or over/)
  // /eula and /sla redirect to these anchors.
  const ids = terms.de.sections.map((section) => section.id)
  assert.ok(ids.includes("nutzungsrechte") && ids.includes("verfuegbarkeit"))
  const config = fs.readFileSync(path.join(process.cwd(), "next.config.mjs"), "utf8")
  assert.match(config, /source: "\/eula", destination: "\/terms#nutzungsrechte"/)
  assert.match(config, /source: "\/sla", destination: "\/terms#verfuegbarkeit"/)
  assert.match(config, /source: "\/partners", destination: "\/technik"/)
})

test("privacy policy carries the retention periods decided by the owner", () => {
  const de = textOf(privacy, "de")
  for (const phrase of [
    /Speicherdauer: 14 Monate/, // page views
    /Sitzungsdaten 90 Tage nach Ende der Sitzung/, // sign-ins
    /12 Monate nach der letzten Nachricht; betrifft sie einen Vertrag, 3 Jahre/, // contact, tickets
    /Nicht bestätigte Anmeldungen löschen wir nach 30 Tagen/, // newsletter
    /Moderationsdaten 12 Monate/,
    /Empfehlungsprotokoll 90 Tage/, // music learning log
    /Bot-Protokolle 14 Tage/,
    /Rechnungen und Buchungsbelege 8 Jahre/,
  ]) {
    assert.match(de, phrase)
  }
})

test("privacy policy covers the security features from rounds 5 to 7", () => {
  const de = textOf(privacy, "de")
  assert.match(de, /geheimen Schlüssel speichern wir verschlüsselt/)
  assert.match(de, /Warn-E-Mails/)
  assert.match(de, /einzelne oder alle widerrufen/)
  assert.match(de, /Protokoll von Verwaltungsaktionen/)
  assert.match(de, /aufgerufene Seite ohne Parameter/)
  for (const recipient of ["24fire", "Cloudflare", "Discord", "Stripe", "Let's Encrypt", "CrowdSec", "GitHub"]) {
    assert.match(de, new RegExp(recipient), `recipient ${recipient}`)
  }
})
