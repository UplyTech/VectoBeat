import { audited, type TeamActor } from "./audit"
import { cleanText, TeamError } from "./errors"
import { may, mayMerge } from "./roles"
import type { Answer, ServiceDeps } from "./service"
import { teamDb, type Db } from "./tickets"
import { plainWords, REPOSITORY, ask, PAGE, rowOf, checkNumber, type IssueRow } from "./github-client"
import { listLabels } from "./github-shared"

export { REPOSITORY, githubSetup } from "./github-client"
export type { IssueRow } from "./github-client"
export { readIssue } from "./github-reading"
export type { CheckResult, IssueDetail } from "./github-reading"
export { listLabels } from "./github-shared"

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

/** Changes to the code that are ready to be looked at. */
export const countWaitingPulls = async (deps: ServiceDeps = {}) =>
  Number((await ask("/search/issues", deps, { query: { q: `repo:${REPOSITORY} is:pr state:open draft:false`, per_page: "1" } }))?.total_count) || 0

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
