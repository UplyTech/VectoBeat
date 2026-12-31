import test from "node:test"
import assert from "node:assert/strict"
import { EventEmitter } from "node:events"
import { openPool } from "@/lib/database-pool"
import { databaseOptions } from "@/lib/database-url.mjs"
import { BASELINE, carryOut, plan } from "../scripts/migrate.mjs"

test("DATABASE_URL keeps its form and its options", () => {
  const options = databaseOptions("mysql://us%40er:p%23ss%2F1@db.example:3307/vecto?connection_limit=4&pool_timeout=3")
  assert.deepEqual(
    [options.host, options.port, options.user, options.password, options.database, options.connectionLimit, options.acquireTimeout, "ssl" in options],
    ["db.example", 3307, "us@er", "p#ss/1", "vecto", 4, 3000, false],
  )
  assert.deepEqual(databaseOptions("mysql://a:b@h/x?sslaccept=strict&sslcert=/ca.pem", () => "CA").ssl, { rejectUnauthorized: true, ca: "CA" })
  assert.equal(databaseOptions("mysql://a:b@h/x").port, 3306)
  assert.throws(() => databaseOptions("postgres://a:geheim@h/x"), (error: Error) => !error.message.includes("geheim"))
  assert.throws(() => databaseOptions("geheim"), (error: Error) => !error.message.includes("geheim"))
})

const fakePool = (connect: () => Promise<any>) => Object.assign(new EventEmitter(), { getConnection: connect, totalConnections: () => 0, end: async () => undefined })

test("a call fails at once while the database is away, and the next one tries again", async () => {
  let pools = 0
  const late = { released: 0, release: async () => void (late.released += 1), query: async () => assert.fail("must not run") }
  let deliver = (_connection: unknown) => {}
  const create = () => {
    pools += 1
    if (pools > 1) return fakePool(async () => ({ query: async () => "answer", release: async () => undefined }))
    const pool = fakePool(() => new Promise((resolve) => (deliver = resolve)))
    setImmediate(() => pool.emit("error", Object.assign(new Error("pool"), { cause: new Error("refused") })))
    return pool
  }
  const pool = openPool("mysql://a:b@h/x", create as never)
  await assert.rejects(pool.query("INSERT"), /refused/)
  // A connection that comes afterwards must not run what was already reported as failed.
  deliver(late)
  await new Promise((done) => setImmediate(done))
  assert.equal(late.released, 1)
  assert.equal(await pool.query("SELECT 1"), "answer")
  assert.equal(pools, 2)
})

test("migrations: new, known and formerly pushed databases", () => {
  const deploy = ["migrate", "deploy"]
  assert.deepEqual(plan({ tables: [], applied: [] }), [deploy])
  assert.deepEqual(plan({ tables: ["user_profiles", "_prisma_migrations"], applied: [BASELINE] }), [deploy])
  const pushed = [["db", "push"], ["migrate", "resolve", "--applied", BASELINE], deploy]
  assert.deepEqual(plan({ tables: ["user_profiles"], applied: [] }), pushed)
  // Marked with the former migrations only, or stopped in the middle of the first one.
  assert.deepEqual(plan({ tables: ["user_profiles", "_prisma_migrations"], applied: ["20250209120000_extend-user-profile-payload"] }), pushed)
  assert.ok(!pushed.flat().some((word) => word.includes("accept-data-loss")))
  const ran: string[][] = []
  assert.deepEqual(carryOut(pushed, (step: string[]) => (ran.push(step), step[0] === "db" ? 1 : 0)), ["db", "push"])
  assert.equal(ran.length, 1, "nothing runs after a failure")
})
