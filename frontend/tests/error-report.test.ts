/** What leaves the server for Sentry: the error and where it happened, nothing about a person. */
import test from "node:test"
import assert from "node:assert/strict"
import http from "node:http"
import type { AddressInfo } from "node:net"
import os from "node:os"
import zlib from "node:zlib"
import { reportError, setReporter } from "@/lib/error-report"
import { bareEvent, startErrorReports, withoutPersons } from "@/lib/error-sentry"
import { logError } from "@/lib/utils/error-handling"

test("messages lose addresses, IPs, account numbers, keys and everything after a question mark", () => {
  const cleaned = withoutPersons("ada@example.org 203.0.113.9 2001:db8::ff00:42:8329 <@123456789012345678> GET /x?token=abc&b=1 Bearer eyJhbGciOi.J9.x mysql://user:pw@db/vb 0123456789abcdef0123456789abcdef")
  for (const part of ["ada", "example.org", "203.0", "2001:db8", "1234567890", "token=abc", "eyJ", "user:pw", "0123456789abcdef"]) assert.equal(cleaned.includes(part), false, `${part} in ${cleaned}`)
  assert.equal(withoutPersons("Cannot read properties of undefined (reading 'channels') at 12:30"), "Cannot read properties of undefined (reading 'channels') at 12:30")
})

test("an event is built from a short list, whatever else is in it stays here", () => {
  const event = bareEvent({
    event_id: "1", level: "error", platform: "node", environment: "production", release: "2.5", server_name: "host-1", timestamp: 1,
    user: { id: "123", ip_address: "203.0.113.9" }, request: { url: "https://x/?a=b", cookies: { a: "b" } }, breadcrumbs: [{ message: "ada" }], extra: { a: 1 }, contexts: { os: {} },
    tags: { route: "/api/x", area: "a@b.de", other: "x" },
    exception: { values: [{ type: "Error", value: "for ada@example.org", mechanism: { type: "generic", data: { url: "x" } }, stacktrace: { frames: [{ filename: "app/a.ts", lineno: 1, function: "f", in_app: true, vars: { secret: 1 }, context_line: "a()" }] } }] },
  })
  assert.deepEqual(Object.keys(event).sort(), ["environment", "event_id", "exception", "level", "platform", "release", "tags", "timestamp"])
  assert.deepEqual(event.tags, { route: "/api/x", area: "[mail]" })
  assert.doesNotMatch(JSON.stringify(event), /ada|203\.0|secret|host-1|cookies|"url"/)
  assert.equal(event.exception!.values![0].stacktrace!.frames![0].context_line, "a()")
})

test("without SENTRY_DSN nothing happens, with it logged errors are reported, but not without end", () => {
  const seen: unknown[] = []
  reportError(new Error("nobody listens"))
  setReporter((error, tags) => seen.push([error, tags]))
  const before = console.error
  console.error = () => undefined
  try {
    const error = new Error("down")
    logError("[VectoBeat] Something failed:", error)
    assert.deepEqual(seen, [[error, { area: "[VectoBeat] Something failed:" }]])
    logError("Only words", "text")
    assert.ok((seen[1] as unknown[])[0] instanceof Error)
    for (let i = 0; i < 100; i++) logError("again", error)
    assert.ok(seen.length <= 30, "a loop does not eat up the quota")
  } finally {
    console.error = before
    setReporter(null)
  }
})

test("the library really sends only that", async () => {
  assert.equal(await startErrorReports({}), false)
  const bodies: string[] = []
  const server = http.createServer((request, response) => {
    const parts: Buffer[] = []
    request.on("data", (part) => parts.push(part)).on("end", () => {
      const body = Buffer.concat(parts)
      bodies.push((request.headers["content-encoding"] === "gzip" ? zlib.gunzipSync(body) : body).toString())
      response.end("{}")
    })
  })
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done))
  const { port } = server.address() as AddressInfo
  try {
    assert.equal(await startErrorReports({ SENTRY_DSN: `http://key@127.0.0.1:${port}/1`, NODE_ENV: "test" }), true)
    const secret = "ada@example.org"
    reportError(new Error(`No plan for ${secret}`, { cause: new Error("because of 203.0.113.9") }), { area: "[VectoBeat] Test" })
    await (await import("@sentry/node")).flush(3000)
    assert.equal(bodies.length, 1)
    assert.match(bodies[0], /No plan for \[mail\]/)
    assert.match(bodies[0], /because of \[ip\]/)
    assert.match(bodies[0], /error-report\.test/)
    assert.doesNotMatch(bodies[0], /"user"|"request"|"contexts"|"breadcrumbs"|"server_name"|203\.0/)
    assert.equal(bodies[0].includes(os.hostname()), false)
  } finally {
    setReporter(null)
    await (await import("@sentry/node")).close(500)
    server.close()
  }
})
