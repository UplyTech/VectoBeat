/**
 * Brings the database to the state of this version. Runs in the container before the website starts, when the
 * old one is already stopped (docs/operations.md).
 *
 *   node scripts/migrate.mjs           apply what is missing
 *   node scripts/migrate.mjs --check   only say what would happen
 *
 * Up to version 2.3.4 the container used `prisma db push`, which leaves no trace of what was applied. Such a
 * database is brought to the first migration once more that way, without allowing any loss of data, and is then
 * marked. From there on only the reviewed files in prisma/migrations count.
 */
import { spawnSync } from "node:child_process"
import { createRequire } from "node:module"
import path from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"

export const BASELINE = "20261231200000_baseline"
const here = path.join(path.dirname(fileURLToPath(import.meta.url)), "..")

/** What has to be done. `tables` are the names in the database, `applied` the finished migrations. */
export const plan = ({ tables, applied }) => {
  const own = tables.filter((name) => name !== "_prisma_migrations")
  if (!own.length || applied.includes(BASELINE)) return [["migrate", "deploy"]]
  return [
    ["db", "push"],
    ["migrate", "resolve", "--applied", BASELINE],
    ["migrate", "deploy"],
  ]
}

/** Runs the steps in order and stops at the first that fails. */
export const carryOut = (steps, run) => {
  for (const step of steps) {
    if (run(step) !== 0) return step
  }
  return null
}

const read = async (connection) => {
  const tables = (await connection.query("SELECT TABLE_NAME AS name FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE()")).map((row) => row.name)
  const applied = tables.includes("_prisma_migrations")
    ? (await connection.query("SELECT migration_name AS name FROM `_prisma_migrations` WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL")).map((row) => row.name)
    : []
  return { tables, applied }
}

const connect = async (mariadb, options, tries = 30) => {
  for (let left = tries; ; left -= 1) {
    try {
      return await mariadb.createConnection(options)
    } catch (error) {
      // The message may name user and host, never the password. A wrong password does not get better by waiting.
      if (left <= 1 || error?.errno === 1045 || error?.errno === 1049) throw new Error(`database not reachable (${error?.code ?? "unknown"})`)
      await new Promise((done) => setTimeout(done, 2000))
    }
  }
}

const main = async () => {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set")
  const require = createRequire(path.join(here, "package.json"))
  const { databaseOptions } = await import(pathToFileURL(path.join(here, "lib", "database-url.mjs")))
  const { connectionLimit: _limit, acquireTimeout: _wait, ...options } = databaseOptions(process.env.DATABASE_URL)
  const connection = await connect(require("mariadb"), options)
  try {
    // Several instances starting together: one works, the others wait and then find nothing to do.
    const [{ got }] = await connection.query("SELECT GET_LOCK('vectobeat_migrate', 300) AS got")
    if (Number(got) !== 1) throw new Error("another instance has been migrating for more than five minutes")
    const steps = plan(await read(connection))
    if (steps.length > 1) console.log("[VectoBeat] This database was made by `prisma db push`. It is moved to migrations now.")
    if (process.argv.includes("--check")) {
      for (const step of steps) console.log(`prisma ${step.join(" ")}`)
      return
    }
    // The program of this image, not npx: that would fetch whatever is newest.
    const cli = path.join(path.dirname(require.resolve("prisma/package.json")), "build", "index.js")
    const failed = carryOut(steps, (step) => spawnSync(process.execPath, [cli, ...step], { cwd: here, stdio: "inherit" }).status)
    if (failed) throw new Error(`"prisma ${failed.join(" ")}" failed. Nothing after it was run, see docs/operations.md.`)
  } finally {
    await connection.end().catch(() => undefined)
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error("[VectoBeat] Database not migrated:", error instanceof Error ? error.message : "unknown error")
    process.exit(1)
  })
}
