/** All English texts of the website, and the files of the languages. */
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { collect, merge } from "./collect.mjs"

export const PROJECT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..")
const FOLDERS = ["app", "components", "lib"]

/** The registry itself, and the legal documents, which exist in German and English only (see legalHref). */
const SKIPPED = /^(lib\/i18n|components\/legal|lib\/legal\/(?!checkout\.ts))/

export const sortKeys = (keys) => [...keys].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))

export const sourceFiles = (root) =>
  FOLDERS.flatMap((folder) => {
    const start = path.join(root, folder)
    if (!fs.existsSync(start)) return []
    return fs
      .readdirSync(start, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile() && /\.tsx?$/.test(entry.name) && !entry.name.endsWith(".d.ts"))
      .map((entry) => path.join(entry.parentPath, entry.name))
      .filter((name) => !SKIPPED.test(path.relative(root, name).split(path.sep).join("/")))
      .sort()
  })

export const messagesFolder = (root) => path.join(root, "lib", "i18n", "messages")

export const readMessages = (root, code) => {
  const file = path.join(messagesFolder(root), `${code}.json`)
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {}
}

/** Texts of the whole project, merged over all files, plus the keys of de.json. */
export const collectProject = (root = PROJECT) => {
  const texts = new Map()
  for (const name of sourceFiles(root)) {
    for (const [text, entry] of collect(fs.readFileSync(name, "utf8"), name)) {
      texts.set(text, { ...(texts.has(text) ? merge(texts.get(text), entry) : entry), fromCode: true })
    }
  }
  for (const text of Object.keys(readMessages(root, "de"))) {
    if (!texts.has(text)) texts.set(text, { catalog: true, inline: null, fromCode: false })
  }
  return texts
}
