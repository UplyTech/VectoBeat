import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { execFileSync } from "node:child_process"
import { pathToFileURL } from "node:url"

const frontendRoot = path.resolve(__dirname, "..")

// next.config.mjs is an ES module; load it in a child process with the given NODE_ENV.
const loadHeaderRules = (nodeEnv: string) => {
  const script =
    "import(process.argv[1]).then(async (m) => { process.stdout.write(JSON.stringify(await m.default.headers())) })"
  const configUrl = pathToFileURL(path.join(frontendRoot, "next.config.mjs")).href
  const output = execFileSync(process.execPath, ["--input-type=module", "-e", script, configUrl], {
    cwd: frontendRoot,
    env: { ...process.env, NODE_ENV: nodeEnv } as NodeJS.ProcessEnv,
    encoding: "utf8",
  })
  return JSON.parse(output) as Array<{ source: string; headers: Array<{ key: string; value: string }> }>
}

test("layout carries no Content-Security-Policy meta tag", () => {
  const layout = fs.readFileSync(path.join(frontendRoot, "app", "layout.tsx"), "utf8")
  assert.doesNotMatch(layout, /httpEquiv=["']Content-Security-Policy["']/i)
})

test("next.config sends the CSP header on every path without unsafe-eval in production", () => {
  const rules = loadHeaderRules("production")
  const cspRules = rules.filter((rule) => rule.headers.some((header) => header.key === "Content-Security-Policy"))
  assert.equal(cspRules.length, 1)
  assert.equal(cspRules[0].source, "/(.*)")
  const csp = cspRules[0].headers.find((header) => header.key === "Content-Security-Policy")!.value
  assert.doesNotMatch(csp, /'unsafe-eval'/)
  assert.match(csp, /default-src 'self'/)
})
