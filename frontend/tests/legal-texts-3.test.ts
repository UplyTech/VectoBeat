import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { imprint } from "@/lib/legal/imprint"
import { privacy } from "@/lib/legal/privacy"
import { terms } from "@/lib/legal/terms"
import { listOpenPlaceholders } from "@/lib/legal/types"
import { sourceOf } from "./sources"
import { textOf } from "./support/legal-texts"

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
  const panel = sourceOf("app/control-panel/page.tsx")
  assert.doesNotMatch(panel, /SLA/)
  assert.match(sourceOf("components/contact-sections.tsx"), /usually reply within 2 working days/)
  assert.doesNotMatch(sourceOf("app/page.tsx"), /24\/7 incident monitoring/)
  assert.doesNotMatch(sourceOf("app/developer/page.tsx"), /SLA/)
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
  const source = sourceOf("lib", "legal", "company.ts")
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
