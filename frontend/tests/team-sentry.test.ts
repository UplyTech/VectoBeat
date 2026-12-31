/** Errors from Sentry: only our projects, no data about visitors, and the access key stays on the server. */
import test from "node:test"
import assert from "node:assert/strict"
import { assignError, countNewErrors, listErrors, readError, sentrySetup, setErrorState } from "@/lib/team/sentry"
import type { TeamError } from "@/lib/team/errors"
import { createFakePrisma, type Row } from "./fake-prisma"

const ENV = { SENTRY_AUTH_TOKEN: "geheim", SENTRY_ORG: "uplytech", SENTRY_PROJECTS: "vb-web, vb-bot" }
const ACTOR = { discordId: "9", name: "Kim" }
const ISSUE = { id: "42", shortId: "WEB-1", title: "TypeError: x", culprit: "app/page", count: "17", userCount: 3, firstSeen: "2026-12-29T10:00:00Z", lastSeen: "2026-12-30T10:00:00Z", status: "unresolved", level: "error", permalink: "https://uplytech.sentry.io/issues/42/", project: { id: "1", slug: "vb-web" }, assignedTo: { type: "user", id: "5", name: "Lu", email: "lu@example.org" } }
const EVENT = {
  user: { ip_address: "203.0.113.9", email: "gast@example.org" },
  entries: [
    { type: "request", data: { url: "https://x/?token=abc", cookies: [["a", "b"]] } },
    { type: "breadcrumbs", data: { values: [{ message: "gast@example.org" }] } },
    { type: "exception", data: { values: [{ type: "TypeError", value: "x is undefined", stacktrace: { frames: [
      { filename: "node_modules/next/a.js", function: "run", lineNo: 1, inApp: false, context: [] },
      { filename: "app/page.tsx", function: "Page", lineNo: 12, inApp: true, vars: { secret: "s3" }, context: [[11, "const a = 1"], [12, "x.y()"]] },
    ] } }] } },
  ],
}

type Call = { url: URL; method: string; body: Row | null; auth: string | null }
const sentry = (answers: Record<string, unknown>) => {
  const calls: Call[] = []
  const fetcher = async (input: string | URL | Request, init: RequestInit = {}) => {
    const url = new URL(String(input))
    calls.push({ url, method: init.method ?? "GET", body: init.body ? JSON.parse(String(init.body)) : null, auth: new Headers(init.headers).get("authorization") })
    const key = `${init.method ?? "GET"} ${url.pathname.replace("/api/0/organizations/uplytech", "")}`
    const answer = answers[key]
    if (typeof answer === "number") return new Response("no", { status: answer })
    return new Response(JSON.stringify(answer ?? {}), { status: 200, headers: { link: '<https://de.sentry.io/x>; rel="previous"; results="false"; cursor="0:0:1", <https://de.sentry.io/x>; rel="next"; results="true"; cursor="0:25:0"' } })
  }
  return { calls, options: { env: ENV, fetcher: fetcher as typeof fetch } }
}

test("without the three values the area names what is missing", async () => {
  assert.deepEqual(sentrySetup({}), { ready: false, missing: ["SENTRY_AUTH_TOKEN", "SENTRY_ORG", "SENTRY_PROJECTS"] })
  const setup = sentrySetup(ENV)
  assert.ok(setup.ready)
  assert.equal(setup.base, "https://de.sentry.io")
  assert.deepEqual(setup.projects, ["vb-web", "vb-bot"])
  await assert.rejects(listErrors({}, { env: {} }), (error: TeamError) => error.code === "not_set_up")
})

test("the list asks for open errors of our projects only and reads the next page", async () => {
  const { calls, options } = sentry({ "GET /issues/": [ISSUE, { ...ISSUE, id: "43", project: { slug: "foreign" } }] })
  const list = await listErrors({ project: "all", q: 'x" project:foreign' }, options)
  assert.deepEqual(list.errors.map((entry) => entry.id), ["42"], "what does not belong to us is dropped")
  assert.deepEqual([list.errors[0].times, list.errors[0].place, list.errors[0].assignee], [17, "web", { id: "5", name: "Lu" }])
  assert.equal(list.next, "0:25:0")
  const query = calls[0].url.searchParams.get("query")!
  assert.equal(calls[0].auth, "Bearer geheim")
  assert.match(query, /is:unresolved/)
  assert.match(query, /project:\[vb-web,vb-bot\]/)
  assert.doesNotMatch(query, /project:foreign/)
  assert.doesNotMatch(JSON.stringify(list), /example\.org/)
  await listErrors({ project: "bot", state: "resolved" }, options)
  assert.match(calls[1].url.searchParams.get("query")!, /is:resolved project:\[vb-bot\]/)
})

test("an error comes with its stack trace and without anything about visitors", async () => {
  const { options } = sentry({ "GET /issues/42/": ISSUE, "GET /issues/42/events/latest/": EVENT, "GET /members/": [{ id: "m", name: "Lu", email: "lu@example.org", user: { id: "5" } }, { id: "n", name: "Neu", user: null }] })
  const error = await readError("42", { ...options, db: createFakePrisma({ teamIssueLink: [{ kind: "error", ref: "42", issue: 7 }] }) })
  assert.deepEqual(error.traces[0].frames.map((frame) => [frame.file, frame.line, frame.own]), [["app/page.tsx", 12, true], ["node_modules/next/a.js", 1, false]], "the place where it broke comes first")
  assert.deepEqual(error.people, [{ id: "5", name: "Lu" }])
  assert.deepEqual(error.issues, [7])
  assert.doesNotMatch(JSON.stringify(error), /203\.0|example\.org|token=|s3/)
})

test("an error of a foreign project or a made-up number is not there", async () => {
  const { options, calls } = sentry({ "GET /issues/42/": { ...ISSUE, project: { slug: "foreign" } } })
  const db = createFakePrisma({ teamAudit: [] })
  for (const work of [() => readError("42", { ...options, db }), () => setErrorState({ actor: ACTOR, id: "42", state: "resolved" }, { ...options, db }), () => readError("../members", { ...options, db })]) {
    await assert.rejects(work(), (error: TeamError) => error.status === 404)
  }
  assert.equal(calls.some((call) => call.method === "PUT"), false)
})

test("solving and assigning go into the log first", async () => {
  const tables: Record<string, Row[]> = { teamAudit: [] }
  const { calls, options } = sentry({ "GET /issues/42/": ISSUE, "PUT /issues/42/": ISSUE, "GET /members/": [{ name: "Lu", user: { id: "5" } }] })
  const deps = { ...options, db: createFakePrisma(tables) }
  await setErrorState({ actor: ACTOR, id: "42", state: "resolved" }, deps)
  await assignError({ actor: ACTOR, id: "42", person: "5" }, deps)
  await assignError({ actor: ACTOR, id: "42", person: null }, deps)
  assert.deepEqual(calls.filter((call) => call.method === "PUT").map((call) => call.body), [{ status: "resolved" }, { assignedTo: "user:5" }, { assignedTo: "" }])
  assert.deepEqual(tables.teamAudit.map((row) => [row.action, row.target, row.ok]), [["resolve_error", "42", true], ["assign_error", "42", true], ["assign_error", "42", true]])
  await assert.rejects(assignError({ actor: ACTOR, id: "42", person: "99" }, deps), (error: TeamError) => error.status === 400)
  await assert.rejects(setErrorState({ actor: ACTOR, id: "42", state: "deleted" }, deps), (error: TeamError) => error.status === 400)
})

test("a refused key and a service that is away are told apart", async () => {
  for (const [status, code] of [[401, "service_refused"], [403, "service_refused"], [500, "service_away"], [429, "service_away"]] as const) {
    await assert.rejects(listErrors({}, sentry({ "GET /issues/": status }).options), (error: TeamError) => error.code === code)
  }
  const down = async () => Promise.reject(new Error("getaddrinfo geheim"))
  await assert.rejects(listErrors({}, { env: ENV, fetcher: down as typeof fetch }), (error: TeamError) => error.code === "service_away" && !/geheim/.test(error.message))
})

test("Today counts errors that are new since yesterday", async () => {
  const { calls, options } = sentry({ "GET /issues/": [ISSUE] })
  assert.equal(await countNewErrors(options), 1)
  assert.match(calls[0].url.searchParams.get("query")!, /firstSeen:-24h/)
})
