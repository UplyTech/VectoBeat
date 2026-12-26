/**
 * Languages: the lookup of texts (translate, pick), the choice of the
 * language and the tool that collects the texts (scripts/i18n.mjs).
 */
import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { CATALOGS } from "@/lib/i18n/catalogs"
import { pick, translate } from "@/lib/i18n/translate"
import { buildPageMetadata } from "@/lib/seo"
import { detectUiLanguage } from "@/lib/ui-language-detect"

/* eslint-disable-next-line @typescript-eslint/no-require-imports */
const tool = require("../scripts/i18n.mjs") as {
  collect: (source: string, fileName?: string) => Map<string, { catalog: boolean; inline: Set<string> | null }>
  addLanguage: (code: string, root: string) => { total: number; missing: number }
  checkLanguages: (root: string) => Array<{ code: string; total: number; missing: string[] }>
}

// A small catalogue of its own: the test must not depend on the wording in de.json.
CATALOGS.de = {
  Save: "Speichern",
  "Save all changes": "Alle Änderungen speichern",
  "{} of {} servers": "{} von {} Servern",
  "{} servers": "{} Server",
  "By {} on {}": "Am {} von {}",
  "Not translated": "",
  "{} not translated": "",
}

test("translate finds exact texts and leaves unknown ones alone", () => {
  assert.equal(translate("Save", "de"), "Speichern")
  assert.equal(translate("Save", "en"), "Save")
  assert.equal(translate("Unknown", "de"), "Unknown")
  assert.equal(translate("42", "de"), "42")
  assert.equal(translate("toString", "de"), "toString")
})

test("translate fills placeholders in their order, the longest pattern first", () => {
  assert.equal(translate("3 of 12 servers", "de"), "3 von 12 Servern")
  assert.equal(translate("12 servers", "de"), "12 Server")
  assert.equal(translate("By Ada on Monday", "de"), "Am Ada von Monday")
  assert.equal(translate("a (b) of $& servers", "de"), "a (b) von $& Servern")
})

test("translate keeps the spaces around a text and ignores line breaks inside", () => {
  assert.equal(translate("  Save ", "de"), "  Speichern ")
  assert.equal(translate("Save\n      all  changes", "de"), "Alle Änderungen speichern")
  assert.equal(translate("   ", "de"), "   ")
})

test("an empty translation falls back to English", () => {
  assert.equal(translate("Not translated", "de"), "Not translated")
  assert.equal(translate("5 not translated", "de"), "5 not translated")
})

test("pick prefers the text next to the English one, then the catalogue", () => {
  assert.equal(pick({ en: "Save", de: "Sichern" }, "de"), "Sichern")
  assert.equal(pick({ en: "Save", de: "Sichern" }, "en"), "Save")
  assert.equal(pick({ en: "Save" }, "de"), "Speichern")
  assert.deepEqual(pick({ en: { title: "Save", list: ["2 servers", 7, null] } }, "de"), { title: "Speichern", list: ["2 Server", 7, null] })
})

test("the language is the stored choice, then the browser's order, then English or German", () => {
  assert.equal(detectUiLanguage(null, "fr-CH, de;q=0.9, en;q=0.8"), "de")
  assert.equal(detectUiLanguage(null, "de;q=0.5, en;q=0.8"), "en")
  assert.equal(detectUiLanguage("en", "de-DE"), "en")
  assert.equal(detectUiLanguage("de-AT", "en"), "de")
  assert.equal(detectUiLanguage("xx", "de"), "de")
  assert.equal(detectUiLanguage(null, "xx-YY"), "en")
  assert.equal(detectUiLanguage(null, null), "de")
  assert.equal(detectUiLanguage("", " "), "de")
})

const FIXTURE = `
const link = (href, en, de, hint) => ({ href, label: { en, de }, hint: { en: hint[0], de: hint[1] } })
export const LINKS = [link("/guide", "Guide", "Anleitung", ["Short steps", "Kurze Schritte"])]
export function Page({ count, name, busy, error }) {
  const title = text({ en: \`\${count} commands\`, de: \`\${count} Befehle\` })
  const rows = text({
    en: [["Sound", "Clean &amp; loud"], { title: "Queue", image: "/queue.png", id: "queue" }],
    de: [["Klang", "Sauber und laut"], { title: "Warteschlange", image: "/queue.png", id: "queue" }],
  })
  return (
    <main title={tr("Main page")} aria-label={translate(\`Page of \${name}\`, language)}>
      <T>Hello {name}, you have {count} songs
        &amp; more</T>
      <T>{busy ? "Saving…" : \`Save \${count} songs\`}</T>
      <T>{error ?? "Something went wrong"}</T>
      <T>Read the <a href="/guide">guide</a> first.</T>
      <T>{/* nothing */}</T>
      <T>{count + 1}</T>
      <T>Guide</T>
      <p>Not collected</p>
      <Button label={tr(name)} />
    </main>
  )
}
`

test("collect finds every kind of text in a source file", () => {
  const texts = tool.collect(FIXTURE)
  assert.deepEqual([...texts.keys()].sort(), [
    "Clean &amp; loud",
    "Guide",
    "Hello {}, you have {} songs & more",
    "Main page",
    "Page of {}",
    "Queue",
    "Read the",
    "Save {} songs",
    "Saving…",
    "Short steps",
    "Something went wrong",
    "Sound",
    "first.",
    "{} commands",
  ])
  assert.equal(texts.get("Queue")?.catalog, false)
  assert.ok(texts.get("Queue")?.inline?.has("de"))
  assert.equal(texts.get("Guide")?.catalog, true, "also used in <T>, so German has to look it up")
})

test("add creates and completes a file, check names what is missing", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "i18n-"))
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  const messages = path.join(root, "lib", "i18n", "messages")
  fs.mkdirSync(path.join(root, "app"), { recursive: true })
  fs.mkdirSync(messages, { recursive: true })
  fs.writeFileSync(path.join(root, "app", "page.tsx"), `const a = <T>Save</T>\nconst b = text({ en: "Open", de: "Öffnen" })\n`)
  fs.writeFileSync(path.join(root, "lib", "i18n", "catalogs.ts"), `import de from "./messages/de.json"\n\nexport const CATALOGS: Books = { de }\n`)
  fs.writeFileSync(path.join(messages, "de.json"), JSON.stringify({ "From data": "Aus Daten" }))
  const read = (code: string) => JSON.parse(fs.readFileSync(path.join(messages, `${code}.json`), "utf8"))

  assert.deepEqual(tool.addLanguage("fr", root), { total: 3, missing: 3 })
  assert.deepEqual(Object.entries(read("fr")), [["From data", ""], ["Open", ""], ["Save", ""]])
  assert.match(fs.readFileSync(path.join(root, "lib", "i18n", "catalogs.ts"), "utf8"), /import fr from "\.\/messages\/fr\.json"[\s\S]*= \{ de, fr \}/)

  fs.writeFileSync(path.join(messages, "fr.json"), JSON.stringify({ Save: "Enregistrer", Old: "Ancien" }))
  assert.deepEqual(tool.addLanguage("fr", root), { total: 4, missing: 2 })
  assert.deepEqual(read("fr"), { "From data": "", Old: "Ancien", Open: "", Save: "Enregistrer" })

  assert.deepEqual(tool.checkLanguages(root), [
    { code: "de", total: 2, missing: ["Save"] },
    { code: "fr", total: 3, missing: ["From data", "Open"] },
  ])
})

test("page metadata names its language and VectoBeat only once", () => {
  const page = buildPageMetadata({ title: "Funktionen | VectoBeat", description: "Text", path: "/features", language: "de" })
  assert.deepEqual(page.title, { absolute: "Funktionen | VectoBeat" })
  assert.equal(page.openGraph?.locale, "de_DE")
})
