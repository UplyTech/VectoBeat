import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import test from "node:test"

const root = path.resolve(__dirname, "..")
const EXTENSIONS = ["", ".ts", ".tsx", ".mjs", "/index.ts", "/index.tsx"]
const NEVER = ["@prisma/client", "@prisma/adapter-mariadb", "mariadb", "ioredis", "nodemailer", "node:fs", "fs", "node:crypto", "crypto", "server-only"]

const read = (file: string) => fs.readFileSync(file, "utf8")
const filesIn = (folder: string): string[] =>
  fs.readdirSync(folder, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? filesIn(path.join(folder, entry.name)) : /\.tsx?$/.test(entry.name) ? [path.join(folder, entry.name)] : []))
/** What a file really loads. Types are gone in the browser. */
const loads = (code: string) =>
  [...code.matchAll(/^(?:import|export)\s+(?!type\b)([^"';]*?)from\s+["']([^"']+)["']|^import\s+["']([^"']+)["']/gm)]
    .filter(([, names]) => !names || !/^\{\s*(?:type\s+\w+(?:\s+as\s+\w+)?\s*,?\s*)+\}\s*$/.test(names))
    .map(([, , from, bare]) => from ?? bare)
const find = (from: string, name: string) => {
  const base = name.startsWith("@/") ? path.join(root, name.slice(2)) : name.startsWith(".") ? path.resolve(path.dirname(from), name) : null
  return base && EXTENSIONS.map((extension) => base + extension).find((file) => fs.existsSync(file) && fs.statSync(file).isFile())
}

test("nothing for the server ends up in the code for the browser", () => {
  const found: string[] = []
  const seen = new Map<string, string>()
  const queue = ["app", "components"].flatMap((folder) => filesIn(path.join(root, folder))).filter((file) => /^(?:\/\*[\s\S]*?\*\/\s*|\/\/.*\n\s*)*["']use client["']/.test(read(file)))
  assert.ok(queue.length > 50)
  queue.forEach((file) => seen.set(file, path.relative(root, file)))
  for (let file = queue.pop(); file; file = queue.pop()) {
    const code = read(file)
    if (/^["']use server["']/.test(code)) continue
    for (const name of loads(code)) {
      if (NEVER.includes(name)) found.push(`${seen.get(file)} loads ${name}`)
      const next = find(file, name)
      if (!next || seen.has(next)) continue
      seen.set(next, `${seen.get(file)} > ${path.relative(root, next)}`)
      queue.push(next)
    }
  }
  assert.deepEqual(found, [])
})
