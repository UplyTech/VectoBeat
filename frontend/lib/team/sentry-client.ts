/** Talks to Sentry. */
import { cleanText, TeamError } from "./errors"
import { askService, type Answer, type Env, type ServiceDeps } from "./service"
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

export type Setup = Extract<ReturnType<typeof sentrySetup>, { ready: true }>

export const setupOf = (deps: ServiceDeps): Setup => {
  const setup = sentrySetup(deps.env)
  if (!setup.ready) throw new TeamError(409, "not_set_up", { missing: setup.missing })
  return setup
}

export const ask = (setup: Setup, path: string, deps: ServiceDeps, init: { method?: string; query?: Record<string, string>; body?: unknown } = {}) => {
  const url = new URL(`${setup.base}/api/0/organizations/${encodeURIComponent(setup.org)}${path}`)
  for (const [name, value] of Object.entries(init.query ?? {})) url.searchParams.set(name, value)
  return askService("Sentry", url, { method: init.method, headers: { Authorization: `Bearer ${setup.token}` }, body: init.body }, deps.fetcher)
}

export type ErrorPlace = "web" | "bot" | "other"
const placeOf = (setup: Setup, slug: string): ErrorPlace => (["web", "bot"] as const)[setup.projects.indexOf(slug)] ?? "other"

export const rowOf = (setup: Setup, issue: Answer) => ({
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

export const ours = (setup: Setup, issue: Answer) => setup.projects.includes(String(issue?.project?.slug ?? ""))

/** Search words without the signs that would turn them into a filter of their own. */
export const plainWords = (value: unknown) => cleanText(value, 100).replace(/[^\p{L}\p{N}\s._/-]+/gu, " ").replace(/(^|\s)-+/g, " ").replace(/\s+/g, " ").trim()
