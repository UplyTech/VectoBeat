/** Tasks and code changes on GitHub: only our repository, merging only for the owner and only what they have seen. */
import test from "node:test"
import assert from "node:assert/strict"
import { changeIssue, commentIssue, countWaitingPulls, createIssue, githubSetup, listIssues, mergePull, readIssue } from "@/lib/team/github"
import type { TeamError } from "@/lib/team/errors"
import { createFakePrisma, type Row } from "./fake-prisma"

const ENV = { GITHUB_TEAM_TOKEN: "geheim" }
const ACTOR = { discordId: "9", name: "Kim" }
const REPO = "/repos/UplyTech/VectoBeat"
const ISSUE = { number: 7, title: "Kein Ton", body: "**Hallo**", state: "open", comments: 1, html_url: "https://github.com/UplyTech/VectoBeat/issues/7", user: { login: "ada" }, labels: [{ name: "bug", color: "ff0000" }], assignees: [], created_at: "2026-12-01T00:00:00Z", updated_at: "2026-12-02T00:00:00Z", repository_url: `https://api.github.com${REPO}` }
const PULL = { ...ISSUE, number: 8, pull_request: { url: "x" }, draft: false }
const SHA = "a".repeat(40)

const github = (answers: Record<string, unknown>) => {
  const calls: Array<{ url: URL; method: string; body: Row | null; auth: string | null }> = []
  const fetcher = async (input: string | URL | Request, init: RequestInit = {}) => {
    const url = new URL(String(input))
    calls.push({ url, method: init.method ?? "GET", body: init.body ? JSON.parse(String(init.body)) : null, auth: new Headers(init.headers).get("authorization") })
    const answer = answers[`${init.method ?? "GET"} ${url.pathname.replace(REPO, "")}`]
    if (typeof answer === "number") return new Response(JSON.stringify({ message: "geheim" }), { status: answer })
    return new Response(JSON.stringify(answer ?? {}), { status: 200 })
  }
  return { calls, options: { env: ENV, fetcher: fetcher as typeof fetch } }
}

test("without a token the area says so", async () => {
  assert.deepEqual(githubSetup({}), { ready: false, missing: ["GITHUB_TEAM_TOKEN"] })
  await assert.rejects(listIssues({}, { env: { GITHUB_TOKEN: "x" } }), (error: TeamError) => error.code === "not_set_up")
})

test("the search stays in our repository, whatever somebody types", async () => {
  const { calls, options } = github({ "GET /search/issues": { total_count: 2, items: [ISSUE, { ...ISSUE, number: 9, repository_url: "https://api.github.com/repos/other/secret" }] } })
  const list = await listIssues({ show: "issues", state: "open", label: "good first issue", q: 'ton" OR repo:other/secret -bug' }, options)
  assert.deepEqual(list.items.map((entry) => entry.number), [7])
  const q = calls[0].url.searchParams.get("q")!
  assert.match(q, /^repo:UplyTech\/VectoBeat is:issue state:open label:"good first issue"/)
  assert.doesNotMatch(q, /repo:other| OR | -bug|ton"/)
  await listIssues({ show: "pulls", state: "all" }, options)
  assert.match(calls[1].url.searchParams.get("q")!, /is:pr(?! state)/)
  assert.equal(calls[0].auth, "Bearer geheim")
})

test("a pull request comes with its checks", async () => {
  const { options } = github({
    "GET /issues/8": PULL, "GET /issues/8/comments": [{ id: 1, body: "Gut", user: { login: "lu" }, created_at: "2026-12-02T00:00:00Z" }], "GET /labels": [{ name: "bug", color: "ff0000" }],
    "GET /pulls/8": { head: { sha: SHA, ref: "fix" }, base: { ref: "main" }, draft: false, merged: false, mergeable: true, additions: 3, deletions: 1, changed_files: 2 },
    [`GET /commits/${SHA}/check-runs`]: { check_runs: [{ id: 1, name: "tests", status: "completed", conclusion: "failure", html_url: "https://github.com/x" }, { id: 2, name: "lint", status: "in_progress", conclusion: null }] },
    [`GET /commits/${SHA}/status`]: { statuses: [{ context: "deploy", state: "success" }] },
  })
  const pull = await readIssue(8, options)
  assert.deepEqual(pull.pull?.checks.map((check) => [check.name, check.result]), [["tests", "bad"], ["lint", "running"], ["deploy", "good"]])
  assert.equal(pull.pull?.sha, SHA)
  assert.equal(pull.comments[0].name, "lu")
})

test("missing rights for checks do not hide the pull request", async () => {
  const { options } = github({ "GET /issues/8": PULL, "GET /issues/8/comments": [], "GET /labels": [], "GET /pulls/8": { head: { sha: SHA, ref: "fix" }, base: { ref: "main" } }, [`GET /commits/${SHA}/check-runs`]: 403, [`GET /commits/${SHA}/status`]: 403 })
  assert.equal((await readIssue(8, options)).pull?.checksKnown, false)
})

test("writing goes into the log, words do not", async () => {
  const tables: Record<string, Row[]> = { teamAudit: [], teamIssueLink: [], contactMessage: [{ id: "t1" }] }
  const { calls, options } = github({ "POST /issues": { number: 12 }, "POST /issues/7/comments": {}, "PATCH /issues/7": {}, "PUT /issues/7/labels": {}, "GET /labels": [{ name: "bug" }] })
  const deps = { ...options, db: createFakePrisma(tables) }
  assert.deepEqual(await createIssue({ actor: ACTOR, role: "support", title: "Kein Ton", body: "Text", ticket: "t1" }, deps), { number: 12 })
  await commentIssue({ actor: ACTOR, number: 7, text: "Danke" }, deps)
  await changeIssue({ actor: ACTOR, number: 7, state: "closed", reason: "not_planned" }, deps)
  await changeIssue({ actor: ACTOR, number: 7, labels: ["bug", "erfunden"] }, deps)
  assert.deepEqual(calls.filter((call) => call.method !== "GET").map((call) => call.body), [{ title: "Kein Ton", body: "Text", labels: [] }, { body: "Danke" }, { state: "closed", state_reason: "not_planned" }, { labels: ["bug"] }])
  assert.deepEqual(tables.teamAudit.map((row) => row.action), ["create_issue", "comment_issue", "close_issue", "label_issue"])
  assert.deepEqual([tables.teamIssueLink[0].kind, tables.teamIssueLink[0].ref, tables.teamIssueLink[0].issue], ["ticket", "t1", 12])
  assert.doesNotMatch(JSON.stringify(tables.teamAudit), /Danke|Kein Ton/)
})

test("support can only open tasks that come from an existing ticket", async () => {
  const { options, calls } = github({ "POST /issues": { number: 12 } })
  const db = createFakePrisma({ teamAudit: [], teamIssueLink: [], contactMessage: [] })
  await assert.rejects(createIssue({ actor: ACTOR, role: "support", title: "x" }, { ...options, db }), (error: TeamError) => error.status === 403)
  await assert.rejects(createIssue({ actor: ACTOR, role: "support", title: "x", ticket: "nope" }, { ...options, db }), (error: TeamError) => error.status === 404)
  assert.equal(calls.length, 0)
})

test("only the owner merges, and only the version they looked at", async () => {
  const tables: Record<string, Row[]> = { teamAudit: [] }
  const { calls, options } = github({ "GET ": { allow_merge_commit: false, allow_squash_merge: true }, "GET /pulls/8": { head: { sha: SHA }, draft: false, merged: false, state: "open" }, "PUT /pulls/8/merge": { merged: true } })
  const deps = { ...options, db: createFakePrisma(tables) }
  for (const role of ["operator", "developer", "support", "member"]) await assert.rejects(mergePull({ actor: ACTOR, role, number: 8, sha: SHA, sure: true }, deps), (error: TeamError) => error.status === 403)
  await assert.rejects(mergePull({ actor: ACTOR, role: "admin", number: 8, sha: SHA, sure: undefined }, deps), (error: TeamError) => error.status === 400)
  await assert.rejects(mergePull({ actor: ACTOR, role: "admin", number: 8, sha: "b".repeat(40), sure: true }, deps), (error: TeamError) => error.code === "changed_meanwhile")
  assert.equal(calls.some((call) => call.method === "PUT"), false)
  await mergePull({ actor: ACTOR, role: "admin", number: 8, sha: SHA, sure: true }, deps)
  assert.deepEqual(calls.at(-1)?.body, { sha: SHA, merge_method: "squash" })
  assert.equal(tables.teamAudit.at(-1)?.action, "merge_pull")
})

test("GitHub says no: the reason stays short and holds no internals", async () => {
  await assert.rejects(readIssue(7, github({ "GET /issues/7": 404 }).options), (error: TeamError) => error.code === "not_found")
  await assert.rejects(readIssue(7, github({ "GET /issues/7": 401 }).options), (error: TeamError) => error.code === "service_refused" && !/geheim/.test(JSON.stringify(error)))
  await assert.rejects(readIssue(Number("x"), github({}).options), (error: TeamError) => error.status === 404)
})

test("Today counts open pull requests without drafts", async () => {
  const { calls, options } = github({ "GET /search/issues": { total_count: 4, items: [] } })
  assert.equal(await countWaitingPulls(options), 4)
  assert.match(calls[0].url.searchParams.get("q")!, /is:pr state:open draft:false/)
})
