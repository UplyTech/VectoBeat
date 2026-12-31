/**
 * The migrations hold exactly the tables and columns of the Prisma schema: production is built from them
 * (scripts/migrate.mjs), never from the schema itself. Types and indexes are compared by `prisma migrate diff`
 * in CI, which needs a database.
 */
import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"

const prisma = path.join(__dirname, "..", "prisma")
const schema = fs.readFileSync(path.join(prisma, "schema.prisma"), "utf8")
const folder = path.join(prisma, "migrations")
const names = fs.readdirSync(folder).filter((name) => fs.statSync(path.join(folder, name)).isDirectory()).sort()
const sqlOf = (name: string) => fs.readFileSync(path.join(folder, name, "migration.sql"), "utf8")

/** Table to columns, as the schema has them. */
const wanted = () => {
  const models = new Set([...schema.matchAll(/^model (\w+) \{/gm)].map((match) => match[1]))
  const tables = new Map<string, Set<string>>()
  for (const [, model, block] of schema.matchAll(/^model (\w+) \{([\s\S]*?)^\}/gm)) {
    const columns = [...block.matchAll(/^ +(\w+)\s+(\w+)(\[\]|\?)?(.*)$/gm)]
      .filter(([, , type]) => !models.has(type))
      .map(([, field, , , rest]) => /@map\("([^"]+)"\)/.exec(rest)?.[1] ?? field)
    tables.set(/@@map\("([^"]+)"\)/.exec(block)?.[1] ?? model, new Set(columns))
  }
  return tables
}

/** Table to columns after all migrations. */
const built = () => {
  const tables = new Map<string, Set<string>>()
  for (const name of names) {
    const sql = sqlOf(name).replace(/^--.*$/gm, "")
    for (const [, table, body] of sql.matchAll(/CREATE TABLE `(\w+)` \(([\s\S]*?)\n\)[^;]*;/g)) {
      tables.set(table, new Set([...body.matchAll(/^\s+`(\w+)`/gm)].map((match) => match[1])))
    }
    for (const [, table, changes] of sql.matchAll(/ALTER TABLE `(\w+)`([^;]*);/g)) {
      for (const [, column] of changes.matchAll(/ADD COLUMN `(\w+)`/g)) tables.get(table)?.add(column)
      for (const [, column] of changes.matchAll(/DROP COLUMN `(\w+)`/g)) tables.get(table)?.delete(column)
    }
    for (const [, table] of sql.matchAll(/DROP TABLE `(\w+)`/g)) tables.delete(table)
  }
  return tables
}

const plain = (tables: Map<string, Set<string>>) => Object.fromEntries([...tables].sort().map(([table, columns]) => [table, [...columns].sort()]))

test("migrations and schema have the same tables and columns", () => {
  assert.deepEqual(plain(built()), plain(wanted()))
})

test("the first migration is the whole schema, the second only touches rows from before", () => {
  assert.equal(names[0], "20261231200000_baseline")
  assert.equal(names[1], "20261231210000_first_values")
  assert.doesNotMatch(sqlOf(names[0]), /^(INSERT|UPDATE|DELETE|DROP)/m)
  const values = sqlOf(names[1]).replace(/^--.*$/gm, "")
  assert.doesNotMatch(values, /\b(ALTER|CREATE|DROP|TRUNCATE)\b/)
  for (const [statement] of values.matchAll(/^(UPDATE|DELETE)[^;]*;/gm)) assert.match(statement, /WHERE/, statement)
})

test("the data steps decided earlier are part of what production runs", () => {
  const flat = sqlOf("20261231210000_first_values").replace(/^--.*$/gm, "").replace(/\s+/g, " ")
  for (const step of [
    /SET `two_factor_enabled` = false, `two_factor_setup_required` = true WHERE `two_factor_enabled` = true AND \(`two_factor_secret` IS NULL/,
    /DELETE FROM `user_backup_codes` WHERE `code_hash` IS NULL;/,
    /SET `path` = SUBSTRING_INDEX\(`path`, '\?', 1\)/,
    /SET `revoked_at` = CURRENT_TIMESTAMP\(3\) WHERE `revoked_at` IS NULL AND `created_at` < '2026-11-20/,
    /SET `ip_hash` = NULL/,
    /JSON_REMOVE\(`metadata`, '\$\.ipAddress', '\$\.location', '\$\.userAgent'\)/,
    /SET `data_sharing` = false/,
  ])
    assert.match(flat, step)
  // Never everybody: only who has not confirmed and was never asked to.
  assert.match(flat, /DELETE FROM `newsletter_subscribers` WHERE `confirmed_at` IS NULL AND `confirmation_sent_at` IS NULL;/)
  // MySQL drops a backslash in a text, so the patterns have none.
  for (const [, pattern] of flat.matchAll(/REGEXP '([^']*)'/g)) assert.doesNotMatch(pattern, /\\/)
})
