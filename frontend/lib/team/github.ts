import { audited, type TeamActor } from "./audit"
import { cleanText, TeamError } from "./errors"
import { may, mayMerge } from "./roles"
import { askService, type Answer, type Env, type ServiceDeps } from "./service"
import { teamDb, type Db } from "./tickets"
import { settingsEnv } from "../settings"

/** Tasks and changes to the code. The token never leaves the server, and every address stays inside one repository. */
export const REPOSITORY = "UplyTech/VectoBeat"
const API = "https://api.github.com"
const PAGE = 25

export const githubSetup = (env: Env = settingsEnv()) => {
  const token = env.GITHUB_TEAM_TOKEN?.trim()
  return token ? { ready: true as const, token } : { ready: false as const, missing: ["GITHUB_TEAM_TOKEN"] }
}

const ask = async (path: string, deps: ServiceDeps, init: { method?: string; query?: Record<string, string>; body?: unknown } = {}): Promise<Answer> => {
  const setup = githubSetup(deps.env)
  if (!setup.ready) throw new TeamError(409, "not_set_up", { missing: setup.missing })
  const base = (deps.env ?? settingsEnv()).GITHUB_API_URL?.trim().replace(/\/+$/, "") || API
  const url = new URL(path.startsWith("/search") ? `${base}${path}` : `${base}/repos/${REPOSITORY}${path}`)
  for (const [name, value] of Object.entries(init.query ?? {})) url.searchParams.set(name, value)
  const headers = { Accept: "application/vnd.github+json", Authorization: `Bearer ${setup.token}`, "User-Agent": "VectoBeat-Team", "X-GitHub-Api-Version": "2022-11-28" }
  return (await askService("GitHub", url, { method: init.method, headers, body: init.body }, deps.fetcher)).data
}

const labelOf = (label: Answer) => ({ name: String(label?.name ?? label ?? ""), color: /^[\da-f]{6}$/i.test(label?.color ?? "") ? String(label.color) : "888888" })
const rowOf = (issue: Answer) => ({
  number: Number(issue.number),
  title: String(issue.title ?? ""),
  open: issue.state === "open",
  pull: Boolean(issue.pull_request),
  draft: Boolean(issue.draft),
  merged: Boolean(issue.pull_request?.merged_at),
  author: String(issue.user?.login ?? ""),
  labels: (issue.labels ?? []).map(labelOf) as Array<{ name: string; color: string }>,
  comments: Number(issue.comments) || 0,
  at: String(issue.created_at ?? ""),
  updated: String(issue.updated_at ?? ""),
})
export type IssueRow = ReturnType<typeof rowOf>

/**
 * Words for the search, without anything GitHub would read as a filter. The
 * token may see more than this repository, so `repo:` must not get through.
 */
const plainWords = (value: unknown) =>
  cleanText(value, 100).replace(/[^\p{L}\p{N}\s._#/-]+/gu, " ").split(/\s+/).map((word) => word.replace(/^-+/, "")).filter((word) => word && !/^(or|and|not)$/i.test(word) && !word.includes("/")).join(" ")

export type IssueFilter = { show?: string | null; state?: string | null; label?: string | null; q?: string | null; page?: number }

export const listIssues = async (filter: IssueFilter, deps: ServiceDeps = {}) => {
  const page = Math.max(0, Math.min(39, Math.floor(filter.page ?? 0) || 0))
  const label = cleanText(filter.label, 60).replace(/["\\]/g, "")
  const words = plainWords(filter.q)
  const q = [
    `repo:${REPOSITORY}`,
    filter.show === "pulls" ? "is:pr" : "is:issue",
    filter.state === "all" ? "" : `state:${filter.state === "closed" ? "closed" : "open"}`,
    label && `label:"${label}"`,
    words,
  ].filter(Boolean).join(" ")
  const data = await ask("/search/issues", deps, { query: { q, sort: "updated", order: "desc", per_page: String(PAGE), page: String(page + 1) } })
  const items = (data?.items ?? []).filter((issue: Answer) => String(issue.repository_url ?? "").toLowerCase().endsWith(`/repos/${REPOSITORY.toLowerCase()}`))
  return { items: items.map(rowOf) as IssueRow[], page, pages: Math.max(1, Math.min(40, Math.ceil((Number(data?.total_count) || 0) / PAGE))) }
}

export const listLabels = async (deps: ServiceDeps = {}) => ((await ask("/labels", deps, { query: { per_page: "100" } })) ?? []).map(labelOf) as Array<{ name: string; color: string }>

/** Changes to the code that are ready to be looked at. */
export const countWaitingPulls = async (deps: ServiceDeps = {}) =>
  Number((await ask("/search/issues", deps, { query: { q: `repo:${REPOSITORY} is:pr state:open draft:false`, per_page: "1" } }))?.total_count) || 0

const checkNumber = (value: unknown) => {
  const number = Number(value)
  if (!Number.isInteger(number) || number < 1 || number > 10_000_000) throw new TeamError(404, "not_found")
  return number
}

export type CheckResult = "good" | "bad" | "running" | "skipped"
const RESULTS: Record<string, CheckResult> = { success: "good", neutral: "skipped", skipped: "skipped", pending: "running" }
const webLink = (value: unknown) => (typeof value === "string" && value.startsWith("https://") ? value : null)

const readChecks = async (sha: string, deps: ServiceDeps) => {
  try {
    const [runs, status] = await Promise.all([ask(`/commits/${sha}/check-runs`, deps, { query: { per_page: "100" } }), ask(`/commits/${sha}/status`, deps, { query: { per_page: "100" } })])
    return {
      known: true,
      checks: [
        ...(runs?.check_runs ?? []).map((run: Answer) => ({ name: String(run.name), result: run.status === "completed" ? (RESULTS[run.conclusion] ?? "bad") : "running", link: webLink(run.html_url) })),
        ...(status?.statuses ?? []).map((entry: Answer) => ({ name: String(entry.context), result: RESULTS[entry.state] ?? "bad", link: webLink(entry.target_url) })),
      ] as Array<{ name: string; result: CheckResult; link: string | null }>,
    }
  } catch {
    // The token may not read checks. That is said on the page instead of looking like "no checks".
    return { known: false, checks: [] }
  }
}

const readPull = async (number: number, deps: ServiceDeps) => {
  const pull = await ask(`/pulls/${number}`, deps)
  const sha = String(pull.head?.sha ?? "")
  const { known, checks } = await readChecks(sha, deps)
  return {
    sha,
    from: String(pull.head?.ref ?? ""),
    into: String(pull.base?.ref ?? ""),
    draft: Boolean(pull.draft),
    merged: Boolean(pull.merged),
    /** null while GitHub still works it out. */
    fits: (pull.mergeable ?? null) as boolean | null,
    added: Number(pull.additions) || 0,
    removed: Number(pull.deletions) || 0,
    files: Number(pull.changed_files) || 0,
    checks,
    checksKnown: known,
  }
}

export const readIssue = async (id: unknown, deps: ServiceDeps = {}) => {
  const number = checkNumber(id)
  const issue = await ask(`/issues/${number}`, deps)
  // More than 100 comments: the newest ones.
  const last = Math.max(1, Math.ceil((Number(issue.comments) || 0) / 100))
  const [comments, labels, pull] = await Promise.all([
    ask(`/issues/${number}/comments`, deps, { query: { per_page: "100", page: String(last) } }),
    listLabels(deps),
    issue.pull_request ? readPull(number, deps) : null,
  ])
  return {
    ...rowOf(issue),
    body: String(issue.body ?? ""),
    link: webLink(issue.html_url),
    comments: (comments ?? []).map((comment: Answer) => ({ id: Number(comment.id), name: String(comment.user?.login ?? ""), body: String(comment.body ?? ""), at: String(comment.created_at ?? "") })) as Array<{ id: number; name: string; body: string; at: string }>,
    older: (last - 1) * 100,
    allLabels: labels,
    pull,
  }
}
export type IssueDetail = Awaited<ReturnType<typeof readIssue>>

const log = <R>(actor: TeamActor, action: string, target: number | string | null, deps: ServiceDeps, work: () => Promise<R>, details?: Record<string, string>) =>
  audited({ actor, area: "github", action, target, details }, work, (deps.db ?? teamDb()) as never)

/** Development opens anything; support only what comes from a ticket. */
export const createIssue = async (input: { actor: TeamActor; role: unknown; title: unknown; body?: unknown; labels?: unknown; ticket?: unknown; error?: unknown }, deps: ServiceDeps = {}) => {
  const db: Db = deps.db ?? teamDb()
  const ticket = cleanText(input.ticket, 64)
  const error = cleanText(input.error, 20)
  if (!may(input.role, "github", "change") && !ticket) throw new TeamError(403, "forbidden")
  if (ticket && (!may(input.role, "tickets") || !(await db.contactMessage.findUnique({ where: { id: ticket } })))) throw new TeamError(404, "not_found")
  if (error && (!may(input.role, "errors") || !/^\d+$/.test(error))) throw new TeamError(404, "not_found")
  const title = cleanText(input.title, 250)
  if (!title) throw new TeamError(400, "empty")
  const labels = Array.isArray(input.labels) && input.labels.length ? await knownLabels(input.labels, deps) : []
  return log(input.actor, "create_issue", ticket || error || null, deps, async () => {
    const issue = await ask("/issues", deps, { method: "POST", body: { title, body: cleanText(input.body, 60_000), labels } })
    const number = Number(issue.number)
    if (ticket || error) await db.teamIssueLink.create({ data: { kind: ticket ? "ticket" : "error", ref: ticket || error, issue: number, createdBy: input.actor.discordId } })
    return { number }
  })
}

const knownLabels = async (wanted: unknown[], deps: ServiceDeps) => {
  const known = new Set((await listLabels(deps)).map((label) => label.name))
  return [...new Set(wanted.filter((name): name is string => typeof name === "string" && known.has(name)))]
}

export const commentIssue = async (input: { actor: TeamActor; number: unknown; text: unknown }, deps: ServiceDeps = {}) => {
  const number = checkNumber(input.number)
  const text = cleanText(input.text, 60_000)
  if (!text) throw new TeamError(400, "empty")
  await log(input.actor, "comment_issue", number, deps, () => ask(`/issues/${number}/comments`, deps, { method: "POST", body: { body: text } }))
}

export const changeIssue = async (input: { actor: TeamActor; number: unknown; state?: unknown; reason?: unknown; labels?: unknown }, deps: ServiceDeps = {}) => {
  const number = checkNumber(input.number)
  if (Array.isArray(input.labels)) {
    const labels = await knownLabels(input.labels, deps)
    await log(input.actor, "label_issue", number, deps, () => ask(`/issues/${number}/labels`, deps, { method: "PUT", body: { labels } }))
  } else if (input.state === "closed") {
    const reason = input.reason === "not_planned" ? "not_planned" : "completed"
    await log(input.actor, "close_issue", number, deps, () => ask(`/issues/${number}`, deps, { method: "PATCH", body: { state: "closed", state_reason: reason } }), { reason })
  } else if (input.state === "open") {
    await log(input.actor, "reopen_issue", number, deps, () => ask(`/issues/${number}`, deps, { method: "PATCH", body: { state: "open" } }))
  } else throw new TeamError(400, "nothing_to_change")
}

/** Puts a change into the main branch: only the owner, only after saying yes, only the version they have seen. */
export const mergePull = async (input: { actor: TeamActor; role: unknown; number: unknown; sha: unknown; sure: unknown }, deps: ServiceDeps = {}) => {
  if (!mayMerge(input.role)) throw new TeamError(403, "forbidden")
  if (input.sure !== true) throw new TeamError(400, "not_confirmed")
  const number = checkNumber(input.number)
  const [pull, repository] = await Promise.all([ask(`/pulls/${number}`, deps), ask("", deps)])
  if (pull.state !== "open" || pull.draft || pull.merged || pull.head?.sha !== input.sha) throw new TeamError(409, "changed_meanwhile")
  // The way of merging that the repository allows.
  const method = repository?.allow_merge_commit !== false ? "merge" : repository.allow_squash_merge !== false ? "squash" : "rebase"
  await log(input.actor, "merge_pull", number, deps, () => ask(`/pulls/${number}/merge`, deps, { method: "PUT", body: { sha: input.sha, merge_method: method } }))
}
