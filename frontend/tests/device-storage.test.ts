import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import test from "node:test"
import { sourceOf } from "./sources"

const root = process.cwd()
const files = (dir: string): string[] =>
  fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? files(path.join(dir, entry.name)) : /\.tsx?$/.test(entry.name) ? [path.join(dir, entry.name)] : []))

/** Names of everything the website writes to a visitor's device, from the constants and calls in the code. */
const storedNames = () => {
  const names = new Set<string>()
  for (const file of ["app", "components", "lib"].flatMap(files).filter((name) => !name.startsWith(path.join("components", "ui") + path.sep))) {
    const code = fs.readFileSync(path.join(root, file), "utf8")
    for (const [, name] of code.matchAll(/Storage\.setItem\(\s*["'`]([\w-]+)/g)) names.add(name)
    for (const [, name] of code.matchAll(/(?:_KEY|COOKIE_NAME) = ["'`]([\w-]+)["'`]/g)) if (/preferred_language|country|panel|vectobeat/.test(name)) names.add(name)
    for (const [, name] of code.matchAll(/[kK]eyOf? = \(\w+: string\) => `([\w-]+_)\$\{/g)) names.add(name)
    for (const [, name] of code.matchAll(/Key = \(\w+: string\) => `([\w-]+_)\$\{/g)) names.add(name)
  }
  return [...names]
}

test("everything stored on the device is named in the privacy policy, in both languages", () => {
  const policy = sourceOf("lib", "legal", "privacy.ts")
  const names = storedNames()
  assert.ok(names.includes("country") && names.includes("panel_menu_"), names.join(", "))
  const missing = names.filter((name) => policy.split(name).length < 3)
  assert.deepEqual(missing, [])
})
