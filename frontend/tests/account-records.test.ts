import test from "node:test"
import assert from "node:assert/strict"
import { exportRecords } from "@/lib/account-records"

test("the export holds what is stored outside the account, found by own ID and own address only", async () => {
  const asked: Record<string, { where: Record<string, unknown>; select: Record<string, true> }> = {}
  const db = new Proxy({}, { get: (_target, table: string) => ({ findMany: async (query: (typeof asked)[string]) => ((asked[table] = query), []) }) })
  await exportRecords("42", [" Me@Example.test ", null, "me@example.test"], db)
  assert.deepEqual(asked.contractCancellation.where, { email: { in: ["me@example.test"] } })
  for (const table of ["planNotice", "userInfraction", "banAppeal"]) assert.deepEqual(asked[table].where, { discordId: "42" })
  // Neither secrets nor people of the team.
  for (const { select } of Object.values(asked)) assert.doesNotMatch(Object.keys(select).join(), /token|hash|moderator/i)
})

test("without a verified address nothing is searched by address", async () => {
  const tables: string[] = []
  const db = new Proxy({}, { get: (_target, table: string) => ({ findMany: async () => (tables.push(table), []) }) })
  await exportRecords("42", [null, undefined], db)
  assert.deepEqual(tables.sort(), ["banAppeal", "planNotice", "userInfraction"])
})
