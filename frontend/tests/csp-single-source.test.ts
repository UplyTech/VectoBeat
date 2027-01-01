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

const directive = (csp: string, name: string) =>
  csp
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name} `))
    ?.slice(name.length + 1)
    .split(" ") ?? []

const productionCsp = () =>
  loadHeaderRules("production")[0].headers.find((header) => header.key === "Content-Security-Policy")!.value

test("production CSP locks down base-uri, forms, framing and plugins", () => {
  const csp = productionCsp()
  assert.deepEqual(directive(csp, "base-uri"), ["'self'"])
  assert.deepEqual(directive(csp, "form-action"), ["'self'"])
  assert.deepEqual(directive(csp, "frame-ancestors"), ["'self'"])
  assert.deepEqual(directive(csp, "object-src"), ["'none'"])
})

test("production img-src lists the used hosts instead of any https source", () => {
  const img = directive(productionCsp(), "img-src")
  assert.ok(!img.includes("https:"), "img-src must not allow every https host")
  for (const source of ["'self'", "data:", "blob:", "https://cdn.discordapp.com"]) {
    assert.ok(img.includes(source), `img-src misses ${source}`)
  }
})

test("localhost is only allowed for connections in development", () => {
  const prodConnect = directive(productionCsp(), "connect-src")
  assert.ok(!prodConnect.some((source) => /localhost|127\.0\.0\.1|\/\/\d+\.\d+\./.test(source)))
  const devCsp = loadHeaderRules("development")[0].headers.find((h) => h.key === "Content-Security-Policy")!.value
  const devConnect = directive(devCsp, "connect-src")
  assert.ok(devConnect.includes("ws://localhost:*"))
})

test("lib/security.ts uses the same policy as the site header", async () => {
  const { getSecurityHeaders } = await import("@/lib/security")
  const { buildContentSecurityPolicy } = await import("@/lib/csp.mjs")
  assert.equal(getSecurityHeaders()["Content-Security-Policy"], buildContentSecurityPolicy(process.env))
  assert.equal(getSecurityHeaders()["X-Frame-Options"], "SAMEORIGIN")
})

test("CSP_IMG_SOURCES is documented and passed as a build-time setting", () => {
  const repoRoot = path.resolve(frontendRoot, "..")
  const envExample = fs.readFileSync(path.join(repoRoot, ".env.example"), "utf8")
  assert.match(envExample, /Build-time only[\s\S]*CSP_IMG_SOURCES=/)
  const dockerfile = fs.readFileSync(path.join(frontendRoot, "Dockerfile"), "utf8")
  const builderStage = dockerfile.split(/^FROM .* AS runner$/m)[0]
  assert.match(builderStage, /^ARG CSP_IMG_SOURCES=/m)
  const compose = fs.readFileSync(path.join(repoRoot, "docker-compose.yml"), "utf8")
  assert.match(compose, /CSP_IMG_SOURCES: \$\{CSP_IMG_SOURCES:-\}/)
})

test("an extra image origin set at build time ends up in img-src", () => {
  const script =
    "import(process.argv[1]).then(async (m) => { process.stdout.write(JSON.stringify(await m.default.headers())) })"
  const configUrl = pathToFileURL(path.join(frontendRoot, "next.config.mjs")).href
  const output = execFileSync(process.execPath, ["--input-type=module", "-e", script, configUrl], {
    cwd: frontendRoot,
    env: { ...process.env, NODE_ENV: "production", CSP_IMG_SOURCES: "https://img.example.org" } as NodeJS.ProcessEnv,
    encoding: "utf8",
  })
  const csp = (JSON.parse(output) as Array<{ headers: Array<{ key: string; value: string }> }>)[0].headers.find(
    (h) => h.key === "Content-Security-Policy",
  )!.value
  assert.ok(directive(csp, "img-src").includes("https://img.example.org"))
})

test("every address of ours in the policy is one that docker-compose.yml gives to the website", () => {
  const compose = fs.readFileSync(path.resolve(frontendRoot, "..", "docker-compose.yml"), "utf8")
  const website = [...compose.matchAll(/routers\.vectobeat-frontend\.rule=Host\(`([^`]+)`\)/g)].map((match) => match[1])
  assert.ok(website.length > 0)
  const ours = [...productionCsp().matchAll(/\b(?:https|wss):\/\/([a-z0-9.-]*uplytech\.de)/g)].map((match) => match[1])
  assert.ok(ours.length > 0)
  for (const host of ours) assert.ok(website.includes(host), `${host} is not served by the website`)
})

test("the public settings reach the build of the website", () => {
  const dockerfile = fs.readFileSync(path.join(frontendRoot, "Dockerfile"), "utf8")
  const compose = fs.readFileSync(path.resolve(frontendRoot, "..", "docker-compose.yml"), "utf8")
  const builder = dockerfile.split(/^FROM .* AS runner$/m)[0]
  assert.match(builder, /^ARG NEXT_PUBLIC_URL=https:\/\/vectobeat\.uplytech\.de$/m)
  for (const [, name] of builder.matchAll(/^ARG (NEXT_PUBLIC_\w+)/gm)) assert.match(compose, new RegExp(`^ +${name}: \\$\\{${name}`, "m"), name)
  // The program of the image moves the database, never whatever npx would fetch.
  assert.match(dockerfile.trim().split("\n").at(-1)!, /node scripts\/migrate\.mjs && exec node/)
  assert.doesNotMatch(dockerfile, /db push/)
})

test("the policy and the server speak of the same addresses", () => {
  const compose = fs.readFileSync(path.join(frontendRoot, "..", "docker-compose.yml"), "utf8")
  const routed = new Set([...compose.matchAll(/Host\(`([^`]+)`\)/g)].map((match) => match[1]))
  assert.ok(routed.has("vectobeat.uplytech.de"))
  const policy = loadHeaderRules("production").flatMap((rule) => rule.headers).find((header) => header.key === "Content-Security-Policy")!.value
  const own = [...policy.matchAll(/(?:https|wss):\/\/([a-z0-9.-]*vectobeat[a-z0-9.-]*)/g)].map((match) => match[1])
  assert.deepEqual(own.filter((host) => !routed.has(host)), [])
})
