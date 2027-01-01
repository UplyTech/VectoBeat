import { test } from "node:test"
import assert from "node:assert/strict"
import path from "node:path"
import { pathToFileURL } from "node:url"

const load = (name: string): Promise<any> => new Function("file", "return import(file)")(pathToFileURL(path.join(__dirname, "../../load", name)).href)
const script = async () => ({ ...(await load("run.mjs")), ...(await load("report.mjs")) })

test("the load test refuses the real website", async () => {
  const { checkTarget } = await script()
  assert.throws(() => checkTarget("https://vectobeat.uplytech.de/pricing", undefined), /real website/)
  assert.throws(() => checkTarget("https://www.vectobeat.uplytech.de", "yes"), /real website/)
  assert.throws(() => checkTarget("ftp://localhost"), /http/)
  assert.equal(checkTarget("https://staging-vectobeat.uplytech.de/x"), "https://staging-vectobeat.uplytech.de")
  assert.equal(checkTarget("http://127.0.0.1:3060/x"), "http://127.0.0.1:3060")
})

test("the numbers of the report", async () => {
  const { percentile, summarise, choose, ROUTES } = await script()
  const hundred = Array.from({ length: 100 }, (_, i) => i + 1)
  assert.deepEqual([percentile(hundred, 0.5), percentile(hundred, 0.95), percentile([], 0.5)], [50, 95, 0])
  // Failed answers count as errors, not as fast ones.
  assert.deepEqual(summarise([{ ms: 100, failed: false }, { ms: 1, failed: true }], 1), { requests: 2, perSecond: 2, failed: 1, errorRate: 0.5, p50: 100, p95: 100, p99: 100 })
  assert.equal(choose(ROUTES, 0).path, "/")
  assert.equal(choose(ROUTES, 0.9999).path, ROUTES.at(-1).path)
})

test("too many errors, much slower than before or nothing at all fail the run", async () => {
  const { judge, page } = await script()
  const part = { requests: 100, perSecond: 1, failed: 0, errorRate: 0, p50: 10, p95: 100, p99: 200 }
  const report = (values: object) => ({ at: "now", target: "http://x", visitors: 1, parts: { soak: { ...part, ...values } }, routes: {}, course: [], problems: [] as string[] })
  assert.deepEqual(judge(report({ p95: 140 }), report({})), [])
  assert.equal(judge(report({ p95: 160 }), report({})).length, 1)
  assert.deepEqual(judge(report({ p95: 38 }), report({ p95: 22 })), [], "so much differs between two machines of GitHub")
  assert.equal(judge(report({ errorRate: 0.02 }), null).length, 1)
  assert.equal(judge(report({ requests: 0 }), null).length, 1)
  assert.match(page({ ...report({}), problems: ["<b>"] }, null), /&#60;b&#62;/)
})
