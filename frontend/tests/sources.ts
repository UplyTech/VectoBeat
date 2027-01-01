import fs from "node:fs"
import path from "node:path"

const ROOT = path.resolve(__dirname, "..")
const ENDINGS = [".ts", ".tsx", ".mjs"]

const parts = (file: string, seen: Set<string>) => {
  if (seen.has(file)) return seen
  seen.add(file)
  for (const [, name] of fs.readFileSync(file, "utf8").matchAll(/(?:from|import\()\s*"(\.{1,2}\/[^"]+)"/g)) {
    const next = ENDINGS.map((ending) => path.resolve(path.dirname(file), name) + ending).find((entry) => fs.existsSync(entry))
    // Only what was divided off: a file in a folder below the first one.
    if (next && path.dirname(next).startsWith(path.dirname([...seen][0]) + path.sep)) parts(next, seen)
  }
  return seen
}

/** The text of a file together with the smaller files it is made of. */
export const sourceOf = (...name: string[]) => [...parts(path.join(ROOT, ...name), new Set())].map((file) => fs.readFileSync(file, "utf8")).join("\n")

/** The file that a smaller one belongs to, or the name itself. */
export const ownerOf = (name: string): string => {
  const [, page] = name.match(/^(.*)\/_parts\//) ?? []
  if (page) return ["route.ts", "page.tsx"].map((file) => `${page}/${file}`).find((file) => fs.existsSync(path.join(ROOT, file))) ?? name
  for (let folder = path.posix.dirname(name); folder.includes("/"); folder = path.posix.dirname(folder)) {
    const owner = ENDINGS.map((ending) => folder + ending).find((file) => fs.existsSync(path.join(ROOT, file)))
    if (owner) return ownerOf(owner)
  }
  return name
}

/** The whole database schema. */
export const databaseSchema = () => {
  const folder = path.join(ROOT, "prisma", "schema")
  return fs.readdirSync(folder).map((file) => fs.readFileSync(path.join(folder, file), "utf8")).join("\n")
}
