/** Creates, completes and checks the file of a language. */
import fs from "node:fs"
import path from "node:path"
import { sortKeys, PROJECT, readMessages, collectProject, messagesFolder } from "./project.mjs"

/** Texts that need an entry in the file of this language. */
const neededFor = (texts, code) => [...texts].filter(([, entry]) => entry.catalog || !entry.inline.has(code)).map(([text]) => text)

const missingFor = (texts, code, messages) => sortKeys(neededFor(texts, code).filter((text) => !messages[text]))

/** Adds the new file to lib/i18n/more-catalogs.ts, so that only the line in languages.ts is left to do by hand. */
const registerCatalog = (root, code) => {
  const files = ["more-catalogs.ts", "catalogs.ts"].map((name) => path.join(root, "lib", "i18n", name)).filter((name) => fs.existsSync(name))
  if (!files.length || files.some((name) => fs.readFileSync(name, "utf8").includes(`./messages/${code}.json`))) return
  const [file] = files
  const source = fs.readFileSync(file, "utf8")
  const next = source
    .replace(/(import \w+ from "\.\/messages\/\w+\.json"\n)(?!import \w+ from "\.\/messages)/, `$1import ${code} from "./messages/${code}.json"\n`)
    .replace(/= \{ ([\w, ]+) \}/, `= { $1, ${code} }`)
  fs.writeFileSync(file, next)
}

/** Creates or completes the file of a language. Existing translations stay, also those without a place in the code. */
export const addLanguage = (code, root = PROJECT) => {
  const messages = readMessages(root, code)
  const keys = sortKeys(new Set([...neededFor(collectProject(root), code), ...Object.keys(messages)]))
  const complete = Object.fromEntries(keys.map((key) => [key, messages[key] ?? ""]))
  fs.mkdirSync(messagesFolder(root), { recursive: true })
  fs.writeFileSync(path.join(messagesFolder(root), `${code}.json`), `${JSON.stringify(complete, null, 2)}\n`)
  registerCatalog(root, code)
  return { total: keys.length, missing: keys.filter((key) => !complete[key]).length }
}

/** Per language file: how many texts it needs and which are missing. */
export const checkLanguages = (root = PROJECT) => {
  const texts = collectProject(root)
  const codes = fs.existsSync(messagesFolder(root)) ? fs.readdirSync(messagesFolder(root)).filter((name) => name.endsWith(".json")).map((name) => name.slice(0, -5)) : []
  return codes.sort().map((code) => ({
    code,
    total: neededFor(texts, code).length,
    missing: missingFor(texts, code, readMessages(root, code)),
  }))
}
