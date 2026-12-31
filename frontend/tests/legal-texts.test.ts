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
import { documentText, listOpenPlaceholders, type LegalDocumentSet } from "@/lib/legal/types"
import { tokenizeInline } from "@/lib/legal/inline"
import { CONSUMER_CONTRACT_PHONE, PRIVACY_EMAIL, SUPPORT_EMAIL } from "@/lib/legal/company"
import { detectUiLanguage, legalHref } from "@/lib/ui-language"
import { fetchDiscordWidgetSummary } from "@/lib/discord-widget"
import { formatLegalDate, resolveLegalLanguage } from "@/components/legal/legal-document"
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime"
import Footer from "@/components/footer"

const SETS: Record<string, LegalDocumentSet> = { imprint, privacy, terms, withdrawal, technology }
const textOf = (set: LegalDocumentSet, lang: "de" | "en") => documentText(set[lang])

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
        if (source.includes("CONSUMER_CONTRACT_PHONE") && !["lib/legal/company.ts", "lib/legal/withdrawal.ts", "lib/legal/terms.ts"].includes(rel)) offenders.push(rel)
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

test("privacy policy states the server facts instead of placeholders (DE/EN)", async () => {
  const { RETENTION } = await import("@/lib/retention")
  const de = textOf(privacy, "de")
  const en = textOf(privacy, "en")
  // Hoster from its imprint.
  for (const text of [de, en]) {
    assert.match(text, /24fire GmbH, Kronenstraße 4, 68723 Schwetzingen/)
    assert.match(text, /Discord, Inc\., Stripe, LLC, Cloudflare, Inc\. (und|and) GitHub, Inc\./)
    assert.match(text, /dataprivacyframework\.gov/)
    assert.match(text, /Art\. 46( Abs\. 2 lit\. c DSGVO|\(2\)\(c\) GDPR)/)
  }
  assert.match(de, /Zugriffsprotokolle des Webservers \(Traefik\) mit IP-Adresse 7 Tage/)
  assert.match(de, /Systemprotokolle des Servers \(journald\) 30 Tage/)
  assert.match(de, /Betriebsprotokolle des Bots 14 Tage/)
  assert.match(de, /höchstens drei Dateien zu je 10 MB pro Dienst/)
  assert.match(de, /IP-Adresse, Zeitpunkt und Art des Angriffs an CrowdSec SAS, Frankreich, und bezieht von dort die gemeinsame Blockliste/)
  assert.match(de, /Für vectobeat\.uplytech\.de und www\.uplytech\.de leitet Cloudflare den Datenverkehr als Proxy durch/)
  assert.match(de, /Data Processing Addendum von Cloudflare/)
  assert.match(de, new RegExp(`Protokoll von Verwaltungsaktionen ${RETENTION.staffAuditDays} Tage`))
  assert.match(en, /access logs of the web server \(Traefik\) with IP address 7 days/)
  assert.match(en, /System logs of the server \(journald\) 30 days/)
  assert.match(en, /CrowdSec SAS, France, and receives the shared block list/)
  assert.match(en, /Cloudflare proxies the traffic/)
  assert.match(en, new RegExp(`Log of staff actions ${RETENTION.staffAuditDays} days`))
  // No placeholder is left in the privacy policy.
  assert.deepEqual(listOpenPlaceholders(privacy.de), [])
  assert.deepEqual(listOpenPlaceholders(privacy.en), [])
})

test("technology page lists names only and is not called a partner page", () => {
  for (const lang of ["de", "en"] as const) {
    const text = textOf(technology, lang)
    // Only the disclaimer "keine Partnerschaften / not partnerships" may mention partners.
    assert.doesNotMatch(text.replace(/Es sind keine Partnerschaften|They are not partnerships/, ""), /partner/i)
    assert.doesNotMatch(text, /\.(png|svg|jpg|webp)/)
  }
  assert.equal(technology.de.title, "Technik, die wir nutzen")
})

test("inline markup links only to safe targets and marks open items", () => {
  assert.deepEqual(tokenizeInline("a [x](javascript:alert(1)) b").map((t) => t.kind), ["text", "text", "text"])
  assert.deepEqual(tokenizeInline("[x](//evil.test)").map((t) => t.kind), ["text"])
  const tokens = tokenizeInline("Mail [s](mailto:support@uplytech.de) **fett** [[OFFEN: X]]")
  assert.deepEqual(tokens.map((t) => t.kind), ["text", "link", "text", "bold", "text", "open"])
})

test("German is the default language for legal pages and the panel", () => {
  assert.equal(resolveLegalLanguage(undefined), "de")
  assert.equal(resolveLegalLanguage("fr"), "de")
  assert.equal(resolveLegalLanguage("en"), "en")
  assert.equal(resolveLegalLanguage(["en", "de"]), "en")
  assert.equal(detectUiLanguage(null, null), "de")
  assert.equal(detectUiLanguage(null, "de-AT"), "de")
  assert.equal(detectUiLanguage(null, "fr-FR"), "en")
  assert.equal(detectUiLanguage("de", "en-US"), "de")
  assert.equal(legalHref("/privacy", "en"), "/privacy?lang=en")
  assert.equal(formatLegalDate("2026-11-19", "de"), "19.11.2026")
  assert.equal(formatLegalDate("2026-11-19", "en"), "19 November 2026")
})

test("footer shows role addresses, all legal links and the support button with its note", () => {
  const html = renderToStaticMarkup(createElement(AppRouterContext.Provider, { value: {} as never }, createElement(Footer)))
  assert.match(html, /mailto:support@uplytech\.de/)
  assert.match(html, /mailto:privacy@uplytech\.de/)
  for (const href of ["/imprint", "/privacy", "/terms", "/widerrufsbelehrung", "/technik"]) {
    assert.match(html, new RegExp(`href="${href}"`), href)
  }
  assert.match(html, />Unterstützen</)
  assert.match(html, /keine Spendenquittung/)
  assert.match(html, /https:\/\/www\.uplytech\.de/)
  assert.doesNotMatch(html, /timhauke@|\+49|href="\/sla"|href="\/partners"|24\/7|EU \/ US \/ APAC/)
})

test("Discord counts are fetched by the server; the browser component calls only our API", async () => {
  const urls: string[] = []
  const fakeFetch = async (url: string) => {
    urls.push(url)
    if (url.includes("/widget.json")) {
      return { ok: true, json: async () => ({ name: "VectoBeat", instant_invite: "javascript:alert(1)", presence_count: 7, members: [] }) }
    }
    return { ok: true, json: async () => ({ approximate_presence_count: 9, approximate_member_count: 40 }) }
  }
  const summary = await fetchDiscordWidgetSummary(fakeFetch, "879435075710746684")
  assert.deepEqual(summary, { name: "VectoBeat", inviteUrl: "https://discord.gg/RkZWWHW9hk", onlineMembers: 9, totalMembers: 40 })
  assert.ok(urls.every((url) => url.startsWith("https://discord.com/api/")))
  assert.equal(await fetchDiscordWidgetSummary(fakeFetch, "not-an-id"), null)

  const component = fs.readFileSync(path.join(process.cwd(), "components/discord-widget.tsx"), "utf8")
  assert.match(component, /fetch\("\/api\/discord\/widget"\)/)
  assert.doesNotMatch(component, /fetch\(`https:\/\/discord\.com/)
})

// Follow-up to issue #55: the privacy policy and the technology must agree.
test("privacy policy and the deletion job use the same periods", async () => {
  const { RETENTION } = await import("@/lib/retention")
  const de = textOf(privacy, "de")
  const en = textOf(privacy, "en")
  assert.match(de, new RegExp(`Speicherdauer: ${RETENTION.pageViewMonths} Monate`))
  assert.match(de, new RegExp(`Sitzungsdaten ${RETENTION.sessionDays} Tage nach Ende der Sitzung`))
  assert.match(de, new RegExp(`Anmeldeverlauf ${RETENTION.loginEventDays} Tage nach der Anmeldung`))
  assert.match(en, new RegExp(`sign-in history ${RETENTION.loginEventDays} days after the sign-in`))
  assert.match(de, new RegExp(`${RETENTION.supportMonths} Monate nach der letzten Nachricht; betrifft sie einen Vertrag, ${RETENTION.supportContractYears} Jahre ab dem Ende des Jahres der letzten Nachricht`))
  assert.match(de, new RegExp(`Moderationsdaten ${RETENTION.moderationMonths} Monate`))
  assert.match(de, new RegExp(`Empfehlungsprotokoll ${RETENTION.musicLearningDays} Tage`))
  assert.match(de, new RegExp(`beenden wir die Mitarbeit, ${RETENTION.declinedTranslatorDays} Tage ab dieser Entscheidung`))
  assert.match(en, new RegExp(`end the cooperation, ${RETENTION.declinedTranslatorDays} days from that decision`))
  assert.match(de, new RegExp(`Nicht bestätigte Anmeldungen löschen wir nach ${RETENTION.unconfirmedNewsletterDays} Tagen`))
  assert.match(en, new RegExp(`${RETENTION.supportMonths} months after the last message; if it concerns a contract, ${RETENTION.supportContractYears} years from the end of the year of the last message`))
  // Review M1/L3: the tables that were missing, with the job's periods.
  assert.match(de, new RegExp(`übrige Vertragsdaten \\(Plan, Server, Laufzeit, Status\\) ${RETENTION.contractYears} Jahre ab dem Ende des Jahres, in dem der Vertrag endete`))
  assert.match(en, new RegExp(`other contract data \\(plan, server, term, status\\) ${RETENTION.contractYears} years from the end of the year in which the contract ended`))
  assert.match(de, new RegExp(`Concierge- und Success-Pod-Anfragen.*Speicherdauer: ${RETENTION.conciergeMonths} Monate nach der letzten Bearbeitung`))
  assert.match(de, new RegExp(`keinen bezahlten Plan mehr hat und der Eintrag seit ${RETENTION.scaleContactMonths} Monaten nicht geändert wurde`))
  assert.match(de, new RegExp(`Protokoll der API-Schlüssel:.*Speicherdauer: ${RETENTION.auditEventMonths} Monate`))
  assert.match(de, new RegExp(`Forum-Protokoll:.*Speicherdauer: ${RETENTION.auditEventMonths} Monate`))
  assert.match(de, new RegExp(`Jeden Export protokollieren wir mit Discord-ID und Zeitpunkt und löschen diesen Eintrag nach ${RETENTION.dataExportLogDays} Tagen`))
  for (const marker of ["Concierge and success pod requests", "Contact person for Enterprise servers", "API key log:", "Forum log:", "We log every export"]) {
    assert.ok(en.includes(marker), `en: ${marker}`)
  }
})

test("privacy policy describes HMAC page views, login events, double opt-in and no phone at checkout", () => {
  for (const lang of ["de", "en"] as const) {
    const text = textOf(privacy, lang)
    assert.match(text, /HMAC/, `${lang}: HMAC`)
    assert.doesNotMatch(text, /SHA-256\) (Ihrer|of your) IP/, `${lang}: old SHA-256 wording`)
    assert.match(text, lang === "de" ? /Anmeldeverlauf: Nach jeder abgeschlossenen Anmeldung/ : /Sign-in history: after every completed sign-in/, `${lang}: login events`)
    // M9: shortened data, who reads it, server admins excluded.
    assert.match(text, lang === "de" ? /letzte Zahl 0, bei IPv6 bleiben nur die ersten 48 Bit/ : /last number is 0, for IPv6 only the first 48 bits/, `${lang}: shortened IP`)
    assert.match(text, lang === "de" ? /jeden dieser Zugriffe protokollieren wir/ : /we log each such access/, `${lang}: staff audit`)
    assert.match(text, lang === "de" ? /Server-Admins sehen .* nur ihre eigenen Anmeldungen/ : /Server admins see only their own sign-ins/, `${lang}: no foreign sign-ins for server admins`)
    assert.doesNotMatch(text, /legt dort keine neuen Einträge an|creates no new entries there/, `${lang}: old wording`)
    assert.match(text, lang === "de" ? /Bestätigungslink/ : /confirmation link/, `${lang}: double opt-in`)
    assert.match(text, lang === "de" ? /Abmeldelink/ : /unsubscribe link/, `${lang}: unsubscribe link`)
    assert.match(text, lang === "de" ? /keine Telefonnummer/ : /no phone number/, `${lang}: checkout without phone`)
  }
  const open = listOpenPlaceholders(privacy.de).join(" ")
  assert.doesNotMatch(open, /Double-Opt-in|Abmeldelink/)
})

test("panel and home page make no response-time or 24/7 monitoring promises", () => {
  const read = (file: string) => fs.readFileSync(path.join(process.cwd(), file), "utf8")
  const panel = read("app/control-panel/page.tsx")
  assert.doesNotMatch(panel, /SLA/)
  assert.match(read("components/contact-sections.tsx"), /usually reply within 2 working days/)
  assert.doesNotMatch(read("app/page.tsx"), /24\/7 incident monitoring/)
  assert.doesNotMatch(read("app/developer/page.tsx"), /SLA/)
})

test("docker compose caps the stdout logs of frontend and bot", () => {
  const compose = fs.readFileSync(path.join(process.cwd(), "..", "docker-compose.yml"), "utf8")
  for (const service of ["frontend", "bot"]) {
    const start = compose.indexOf(`  ${service}:`)
    assert.ok(start >= 0, `${service} missing`)
    const rest = compose.slice(start + 3)
    const next = rest.search(/\r?\n {2}[a-z][\w-]*:\r?\n/)
    const block = next >= 0 ? rest.slice(0, next) : rest
    assert.match(block, /logging:[\s\S]*?driver: json-file/, `${service}: logging driver`)
    assert.match(block, /max-size: "?\d+m"?/, `${service}: max-size`)
    assert.match(block, /max-file: "?\d+"?/, `${service}: max-file`)
  }
})

test("review M7: terms say whether the contract text is stored and accessible (Art. 246c Nr. 2 EGBGB)", () => {
  const de = textOf(terms, "de")
  const en = textOf(terms, "en")
  assert.match(de, /\(5\) Wir speichern den Vertragstext/)
  assert.match(de, /stellen wir im Konto nicht zum Abruf bereit; Sie erhalten sie mit der Bestätigung per E-Mail/)
  assert.match(en, /\(5\) We store the contract text/)
  assert.match(de, /verlangen, dass wir vor Ablauf der Widerrufsfrist beginnen/)
})

test("review L1 / security review: the unused two-factor marker is no longer written nor listed", () => {
  // It was only written, never read; the server keeps the 2FA state of the session.
  const roots = ["app", "components", "lib", "hooks"].map((dir) => path.join(__dirname, "..", dir))
  const files: string[] = []
  const walk = (dir: string) => {
    if (!fs.existsSync(dir)) return
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) walk(full)
      else if (/\.(ts|tsx)$/.test(entry.name) && !full.includes(`${path.sep}legal${path.sep}`)) files.push(full)
    }
  }
  roots.forEach(walk)
  for (const file of files) assert.doesNotMatch(fs.readFileSync(file, "utf8"), /two_factor_verified/, file)
  assert.doesNotMatch(textOf(privacy, "de"), /two_factor_verified/)
  assert.doesNotMatch(textOf(privacy, "en"), /two_factor_verified/)
})

test("review L2: no legal-form placeholder; the VAT placeholder names the business ID number (DE/EN)", () => {
  const de = textOf(imprint, "de")
  const en = textOf(imprint, "en")
  assert.doesNotMatch(de, /Rechtsform/)
  assert.doesNotMatch(en, /Legal form/)
  assert.match(de, /Wirtschafts-Identifikationsnummer \(§ 5 Abs\. 1 Nr\. 6 DDG\)/)
  assert.match(en, /business identification number/)
  assert.equal(listOpenPlaceholders(imprint.de).length, listOpenPlaceholders(imprint.en).length)
})

test("only legal form, VAT and the price tax note stay open; they wait for the UplyTech API (#80)", async () => {
  const { OPEN } = await import("@/lib/legal/company")
  const source = fs.readFileSync(path.join(__dirname, "..", "lib", "legal", "company.ts"), "utf8")
  assert.match(source, /UplyTech API \(issue #80\)/)
  assert.deepEqual(Object.keys(OPEN).sort(), ["priceTaxDe", "priceTaxEn", "vatDe", "vatEn"])
  for (const value of Object.values(OPEN)) assert.match(value, /^\[\[OFFEN: /)
  // Terms and privacy policy have no other open item left.
  for (const set of [terms, privacy]) {
    for (const lang of ["de", "en"] as const) {
      for (const marker of listOpenPlaceholders(set[lang])) {
        assert.ok((Object.values(OPEN) as string[]).includes(marker), `unexpected open item: ${marker}`)
      }
    }
  }
})
