import test from "node:test"
import assert from "node:assert/strict"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { privacy } from "@/lib/legal/privacy"
import { technology } from "@/lib/legal/technology"
import { listOpenPlaceholders } from "@/lib/legal/types"
import { tokenizeInline } from "@/lib/legal/inline"
import { detectUiLanguage, legalHref } from "@/lib/ui-language"
import { fetchDiscordWidgetSummary } from "@/lib/discord-widget"
import { formatLegalDate, resolveLegalLanguage } from "@/components/legal/legal-document"
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime"
import Footer from "@/components/footer"
import { sourceOf } from "./sources"
import { textOf } from "./support/legal-texts"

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

  const component = sourceOf("components/discord-widget.tsx")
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
