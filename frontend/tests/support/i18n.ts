/** What the tests "i18n" share. */
import { CATALOGS } from "@/lib/i18n/catalogs"

export const tool = require("../../scripts/i18n.mjs") as {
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

export const FIXTURE = `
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
