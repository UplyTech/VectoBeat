import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import test from "node:test"
import { GUIDE } from "../lib/guide"
import { HELP_TREE } from "../lib/help-tree"

test("every way through the questions ends with an answer", () => {
  const seen = new Set<string>()
  const walk = (id: string, trail: string[]) => {
    assert.ok(HELP_TREE[id], `${id} is missing`)
    assert.ok(!trail.includes(id), `${id} leads back to itself`)
    seen.add(id)
    const node = HELP_TREE[id]
    if ("question" in node) for (const option of node.options) walk(option.to, [...trail, id])
  }
  walk("start", [])
  assert.deepEqual(Object.keys(HELP_TREE).filter((id) => !seen.has(id)), [], "never reached")
})

test("links and commands in the answers exist", () => {
  const commands = JSON.stringify(fs.readFileSync(path.join(process.cwd(), "..", "docs", "command_reference.md"), "utf8"))
  for (const [id, node] of Object.entries(HELP_TREE)) {
    if ("question" in node) continue
    const { link, command } = node.answer
    if (command) assert.ok(commands.includes(command.split(" ").slice(0, command.startsWith("/dj") ? 2 : 1).join(" ")), `${id}: ${command}`)
    if (!link || link.href.startsWith("#")) continue
    if (link.href.startsWith("/guide/")) assert.ok(GUIDE.some((article) => `/guide/${article.slug}` === link.href), id)
    else assert.ok(fs.existsSync(path.join(process.cwd(), "app", link.href, "page.tsx")), id)
  }
})
