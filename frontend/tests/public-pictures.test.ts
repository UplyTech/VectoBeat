import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import test from "node:test"
import { sourceOf } from "./sources"

const root = process.cwd()
const files = (dir: string): string[] =>
  fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? files(path.join(dir, entry.name)) : /\.tsx?$/.test(entry.name) ? [path.join(dir, entry.name)] : []))

test("every picture and sound named in the code is there", () => {
  const missing: string[] = []
  for (const file of ["app", "components", "lib"].flatMap(files)) {
    for (const [, name] of fs.readFileSync(path.join(root, file), "utf8").matchAll(/["'`](\/(?:3d|shots|sounds|images|icons)\/[\w/-]+\.(?:webp|png|svg|jpg|mp4|mp3|ogg|woff2))["'`]/g)) {
      if (!fs.existsSync(path.join(root, "public", name))) missing.push(`${file}: ${name}`)
    }
  }
  assert.deepEqual(missing, [])
})

test("the skull has a hat for every festive time", () => {
  const code = sourceOf("components", "site", "skull-toy.tsx")
  const hats = [...(code.match(/const HATS = \{([^}]*)\}/)?.[1] ?? "").matchAll(/: "(\w+)"/g)].map(([, name]) => name)
  assert.ok(hats.length >= 4)
  assert.deepEqual(hats.filter((name) => !fs.existsSync(path.join(root, "public", "3d", `skull-${name}.webp`))), [])
})
