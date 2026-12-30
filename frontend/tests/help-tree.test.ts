import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import test from "node:test"
import { QUESTIONS, type Question } from "../lib/support/questions"

const leaves = (list: Question[]): Question[] => list.flatMap((entry) => (entry.next ? leaves(entry.next) : [entry]))

test("links and commands in the answers exist", () => {
  const commands = fs.readFileSync(path.join(process.cwd(), "..", "docs", "command_reference.md"), "utf8")
  for (const { label, link, command } of leaves(QUESTIONS)) {
    if (command) assert.ok(commands.includes(command.split(" ").slice(0, command.startsWith("/dj") ? 2 : 1).join(" ")), `${label.en}: ${command}`)
    if (link) assert.ok(fs.existsSync(path.join(process.cwd(), "app", link.href, "page.tsx")), label.en)
  }
})
