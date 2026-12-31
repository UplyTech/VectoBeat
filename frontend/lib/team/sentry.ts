import { audited, type TeamActor } from "./audit"
import { cleanText, TeamError } from "./errors"
import { askService, type Answer, type Env, type ServiceDeps } from "./service"
import { teamDb, type Db } from "./tickets"
import { settingsEnv } from "../settings"

/** Errors of website and bot, read from Sentry. Nothing of it is stored here. */
const NAMES = ["SENTRY_AUTH_TOKEN", "SENTRY_ORG", "SENTRY_PROJECTS"] as const
const EUROPE = "https://de.sentry.io"

export const sentrySetup = (env: Env = settingsEnv()) => {
  const missing = NAMES.filter((name) => !env[name]?.trim())
  if (missing.length) return { ready: false as const, missing: [...missing] }
  return {
    ready: true as const,
    base: (env.SENTRY_BASE_URL?.trim() || EUROPE).replace(/\/+$/, ""),
    token: env.SENTRY_AUTH_TOKEN!.trim(),
    org: env.SENTRY_ORG!.trim(),
    /** The website comes first, then the bot. */
    projects: env.SENTRY_PROJECTS!.split(",").map((slug) => slug.trim()).filter((slug) => /^[\w-]+$/.test(slug)),
  }
}
type Setup = Extract<ReturnType<typeof sentrySetup>, { ready: true }>

const setupOf = (deps: ServiceDeps): Setup => {
  const setup = sentrySetup(deps.env)
  if (!setup.ready) throw new TeamError(409, "not_set_up", { missing: setup.missing })
  return setup
}

const ask = (setup: Setup, path: string, deps: ServiceDeps, init: { method?: string; query?: Record<string, string>; body?: unknown } = {}) => {
  const url = new URL(`${setup.base}/api/0/organizations/${encodeURIComponent(setup.org)}${path}`)
  for (const [name, value] of Object.entries(init.query ?? {})) url.searchParams.set(name, value)
  return askService("Sentry", url, { method: init.method, headers: { Authorization: `Bearer ${setup.token}` }, body: init.body }, deps.fetcher)
}

export type ErrorPlace = "web" | "bot" | "other"
const placeOf = (setup: Setup, slug: string): ErrorPlace => (["web", "bot"] as const)[setup.projects.indexOf(slug)] ?? "other"

const rowOf = (setup: Setup, issue: Answer) => ({
  id: String(issue.id),
  name: String(issue.shortId ?? issue.id),
  title: String(issue.title ?? "").slice(0, 300),
  where: String(issue.culprit ?? "").slice(0, 300),
  place: placeOf(setup, String(issue.project?.slug ?? "")),
  times: Number(issue.count) || 0,
  affected: Number(issue.userCount) || 0,
  first: String(issue.firstSeen ?? ""),
  last: String(issue.lastSeen ?? ""),
  solved: issue.status === "resolved",
  // The address of the colleague stays in Sentry.
  assignee: issue.assignedTo ? { id: String(issue.assignedTo.id), name: String(issue.assignedTo.name ?? "") } : null,
})
export type ErrorRow = ReturnType<typeof rowOf>

const ours = (setup: Setup, issue: Answer) => setup.projects.includes(String(issue?.project?.slug ?? ""))

/** Search words without the signs that would turn them into a filter of their own. */
const plainWords = (value: unknown) => cleanText(value, 100).replace(/[^\p{L}\p{N}\s._/-]+/gu, " ").replace(/(^|\s)-+/g, " ").replace(/\s+/g, " ").trim()

export type ErrorFilter = { project?: string | null; state?: string | null; q?: string | null; sort?: string | null; cursor?: string | null }

export const listErrors = async (filter: ErrorFilter, deps: ServiceDeps = {}) => {
  const setup = setupOf(deps)
  const wanted = filter.project === "web" ? setup.projects.slice(0, 1) : filter.project === "bot" ? setup.projects.slice(1, 2) : setup.projects
  if (!wanted.length) return { errors: [], next: null }
  const words = plainWords(filter.q)
  const { data, headers } = await ask(setup, "/issues/", deps, {
    query: {
      project: "-1",
      query: [`is:${filter.state === "resolved" ? "resolved" : "unresolved"}`, `project:[${wanted.join(",")}]`, words && `"${words}"`].filter(Boolean).join(" "),
      sort: filter.sort === "often" ? "freq" : "date",
      statsPeriod: "14d",
      limit: "25",
      ...(/^\d+:\d+:\d+$/.test(filter.cursor ?? "") ? { cursor: filter.cursor! } : {}),
    },
  })
  const next = /rel="next"; results="true"; cursor="([\d:]+)"/.exec(headers.get("link") ?? "")?.[1] ?? null
  return { errors: (Array.isArray(data) ? data : []).filter((issue) => ours(setup, issue)).map((issue) => rowOf(setup, issue)), next }
}

/** Errors nobody had seen before yesterday. */
export const countNewErrors = async (deps: ServiceDeps = {}) => {
  const setup = setupOf(deps)
  const { data } = await ask(setup, "/issues/", deps, { query: { project: "-1", query: `is:unresolved firstSeen:-24h project:[${setup.projects.join(",")}]`, statsPeriod: "24h", limit: "100" } })
  return (Array.isArray(data) ? data : []).filter((issue) => ours(setup, issue)).length
}

/** The issue, if it belongs to one of our projects. The number is checked before it becomes part of an address. */
const load = async (setup: Setup, id: string, deps: ServiceDeps): Promise<Answer> => {
  if (!/^\d{1,20}$/.test(id)) throw new TeamError(404, "not_found")
  const { data } = await ask(setup, `/issues/${id}/`, deps)
  if (!ours(setup, data)) throw new TeamError(404, "not_found")
  return data
}

const members = async (setup: Setup, deps: ServiceDeps): Promise<Array<{ id: string; name: string }>> => {
  try {
    const { data } = await ask(setup, "/members/", deps)
    return (Array.isArray(data) ? data : []).flatMap((member: Answer) => (member.user?.id ? [{ id: String(member.user.id), name: String(member.name || member.user.name || member.user.id).replace(/@.*/, "") }] : []))
  } catch {
    // The key may read errors but not the list of colleagues. Then nobody can be chosen.
    return []
  }
}

const frameOf = (frame: Answer) => ({
  file: String(frame.filename ?? frame.module ?? frame.absPath ?? "?").slice(0, 300),
  call: frame.function ? String(frame.function).slice(0, 200) : null,
  line: Number(frame.lineNo) || null,
  own: Boolean(frame.inApp),
  code: ((Array.isArray(frame.context) ? frame.context : []) as Answer[]).slice(0, 12).map((entry) => ({ line: Number(entry?.[0]) || 0, text: String(entry?.[1] ?? "").slice(0, 300) })),
})

/** Only the exception itself is taken over. Addresses, cookies, breadcrumbs and values of variables stay in Sentry. */
const tracesOf = (event: Answer) => {
  const values = (event?.entries ?? []).find((entry: Answer) => entry?.type === "exception")?.data?.values ?? []
  return (Array.isArray(values) ? values : [])
    .slice(-5)
    .reverse()
    .map((value: Answer) => ({ type: String(value.type ?? ""), message: String(value.value ?? "").slice(0, 2000), frames: [...(value.stacktrace?.frames ?? [])].reverse().slice(0, 60).map(frameOf) }))
}

export const readError = async (id: string, deps: ServiceDeps = {}) => {
  const setup = setupOf(deps)
  const issue = await load(setup, id, deps)
  const db = deps.db ?? teamDb()
  const [event, people, links] = await Promise.all([
    ask(setup, `/issues/${id}/events/latest/`, deps).then(({ data }) => data, () => null),
    members(setup, deps),
    db.teamIssueLink.findMany({ where: { kind: "error", ref: id } }) as Promise<Db[]>,
  ])
  const link = String(issue.permalink ?? "")
  return { ...rowOf(setup, issue), traces: tracesOf(event), people, issues: links.map((entry) => entry.issue as number), link: link.startsWith("https://") ? link : null }
}
export type ErrorDetail = Awaited<ReturnType<typeof readError>>

export const setErrorState = async (input: { actor: TeamActor; id: string; state: unknown }, deps: ServiceDeps = {}) => {
  if (input.state !== "resolved" && input.state !== "unresolved") throw new TeamError(400, "nothing_to_change")
  const setup = setupOf(deps)
  const { state } = input
  await load(setup, input.id, deps)
  await audited({ actor: input.actor, area: "errors", action: state === "resolved" ? "resolve_error" : "reopen_error", target: input.id }, () => ask(setup, `/issues/${input.id}/`, deps, { method: "PUT", body: { status: state } }), (deps.db ?? teamDb()) as never)
}

export const assignError = async (input: { actor: TeamActor; id: string; person: unknown }, deps: ServiceDeps = {}) => {
  const setup = setupOf(deps)
  await load(setup, input.id, deps)
  const person = input.person || null
  if (person && !(await members(setup, deps)).some((member) => member.id === person)) throw new TeamError(400, "unknown_person")
  await audited({ actor: input.actor, area: "errors", action: "assign_error", target: input.id }, () => ask(setup, `/issues/${input.id}/`, deps, { method: "PUT", body: { assignedTo: person ? `user:${person}` : "" } }), (deps.db ?? teamDb()) as never)
}
