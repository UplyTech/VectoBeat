/** The lists behind /translate. */
import crypto from "node:crypto"
import fs from "node:fs"
import path from "node:path"
import { PROJECT, sourceFiles, collectProject, readMessages, sortKeys } from "./project.mjs"
import { collect, merge } from "./collect.mjs"

/** Enough to tell a few thousand texts apart, see lib/i18n/source-texts.ts. */
const shortHash = (text) => crypto.createHash("sha256").update(text).digest("hex").slice(0, 10)

/** Pages that only the team sees. Volunteers have better things to do than to translate those. */
const TEAM_ONLY = /^(components\/team|app\/control-panel\/admin|app\/api|lib\/team)\//

/**
 * What volunteers can translate. The running website has no source code to read, so the
 * list is a file. `inline` texts have their German version next to them in the code.
 * `places` says which texts stand in a file, in their order there, by the beginning of their hash.
 */
export const listSources = (root = PROJECT) => {
  const texts = new Map()
  const files = new Map()
  for (const name of sourceFiles(root)) {
    const file = path.relative(root, name).split(path.sep).join("/")
    if (TEAM_ONLY.test(file)) continue
    const own = collect(fs.readFileSync(name, "utf8"), name)
    if (own.size) files.set(file, [...own.keys()])
    for (const [text, entry] of own) texts.set(text, texts.has(text) ? merge(texts.get(text), entry) : entry)
  }
  // Texts from data stand only in the German file.
  const everywhere = collectProject(root)
  for (const [text, entry] of everywhere) if (!entry.fromCode) texts.set(text, entry)
  const german = readMessages(root, "de")
  const isCatalog = (text, entry) => entry.catalog || Boolean(german[text])
  const catalog = sortKeys([...texts].filter(([text, entry]) => isCatalog(text, entry)).map(([text]) => text))
  const inline = sortKeys([...texts].filter(([text, entry]) => !isCatalog(text, entry)).map(([text]) => text))
  return { catalog, inline, places: Object.fromEntries([...files].map(([file, own]) => [file, own.map(shortHash).join(" ")])) }
}

const textsFile = (root, name) => path.join(root, "lib", "i18n", "texts", name)

/** One line for each text and each file, so that a change stays readable on GitHub. */
const sourceLists = (root) => {
  const { catalog, inline, places } = listSources(root)
  const files = Object.entries(places).map(([file, texts]) => `  ${JSON.stringify(file)}: ${JSON.stringify(texts)}`)
  const list = (texts) => `${JSON.stringify(texts, null, 1)}\n`
  return { "website-catalog.json": list(catalog), "website-inline.json": list(inline), "website-places.json": `{\n${files.join(",\n")}\n}\n` }
}

export const sourcesAreOld = (root = PROJECT) =>
  Object.entries(sourceLists(root)).some(([name, text]) => !fs.existsSync(textsFile(root, name)) || fs.readFileSync(textsFile(root, name), "utf8") !== text)

export const writeSources = (root = PROJECT) => {
  for (const [name, text] of Object.entries(sourceLists(root))) {
    fs.mkdirSync(path.dirname(textsFile(root, name)), { recursive: true })
    fs.writeFileSync(textsFile(root, name), text)
  }
}
