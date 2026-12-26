/**
 * Columns added by the #55 migrations sit in the Prisma model of the same
 * table. A field in the wrong model makes Prisma read a column that does not
 * exist (found after cc1dbde: confirmation_channel had landed in
 * NewsletterSubscriber). No database needed.
 */
import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"

const prisma = path.join(__dirname, "..", "prisma")
const schema = fs.readFileSync(path.join(prisma, "schema.prisma"), "utf8")

/** model block text per table name (@@map), or per model name without @@map. */
const modelsByTable = () => {
  const map = new Map<string, string>()
  for (const match of schema.matchAll(/^model (\w+) \{([\s\S]*?)^\}/gm)) {
    const table = /@@map\("([^"]+)"\)/.exec(match[2])?.[1] ?? match[1]
    map.set(table, match[2])
  }
  return map
}

const columnsOf = (block: string) =>
  new Set(
    [...block.matchAll(/^\s+(\w+)\s+[\w?[\]]+(.*)$/gm)]
      .filter((line) => !line[1].startsWith("@@"))
      .map((line) => /@map\("([^"]+)"\)/.exec(line[2])?.[1] ?? line[1]),
  )

test("every column of the migrations from 2026-11-19 on is in the model of its table", () => {
  const models = modelsByTable()
  // Review R3: every migration from 20261119 on, also 202611200* and later.
  const dirs = fs.readdirSync(path.join(prisma, "migrations")).filter((dir) => /^\d{14}/.test(dir) && dir.slice(0, 8) >= "20261119")
  assert.ok(dirs.length >= 5)
  assert.ok(dirs.some((dir) => dir.startsWith("20261120")), "the 2026-11-20 migrations are covered")
  let checked = 0
  for (const dir of dirs) {
    const sql = fs.readFileSync(path.join(prisma, "migrations", dir, "migration.sql"), "utf8")
    for (const create of sql.matchAll(/CREATE TABLE `(\w+)` \(([\s\S]*?)\n\);/g)) {
      const columns = columnsOf(models.get(create[1]) ?? "")
      assert.ok(models.has(create[1]), `${dir}: no model for ${create[1]}`)
      for (const column of create[2].matchAll(/^\s+`(\w+)`/gm)) {
        assert.ok(columns.has(column[1]), `${dir}: ${create[1]}.${column[1]} missing in the model`)
        checked += 1
      }
    }
    for (const alter of sql.matchAll(/ALTER TABLE `(\w+)`([^;]*);/g)) {
      for (const column of alter[2].matchAll(/ADD COLUMN `(\w+)`/g)) {
        assert.ok(columnsOf(models.get(alter[1]) ?? "").has(column[1]), `${dir}: ${alter[1]}.${column[1]} missing in the model`)
        checked += 1
      }
    }
  }
  assert.ok(checked > 10)
  assert.ok(!columnsOf(models.get("newsletter_subscribers") ?? "").has("confirmation_channel"))
})
