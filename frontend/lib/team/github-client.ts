/** Talks to GitHub. */
import { cleanText, TeamError } from "./errors"
import { askService, type Answer, type Env, type ServiceDeps } from "./service"
import { settingsEnv } from "../settings"

/** Tasks and changes to the code. The token never leaves the server, and every address stays inside one repository. */
export const REPOSITORY = "UplyTech/VectoBeat"

const API = "https://api.github.com"
export const PAGE = 25

export const githubSetup = (env: Env = settingsEnv()) => {
  const token = env.GITHUB_TEAM_TOKEN?.trim()
  return token ? { ready: true as const, token } : { ready: false as const, missing: ["GITHUB_TEAM_TOKEN"] }
}

export const ask = async (path: string, deps: ServiceDeps, init: { method?: string; query?: Record<string, string>; body?: unknown } = {}): Promise<Answer> => {
  const setup = githubSetup(deps.env)
  if (!setup.ready) throw new TeamError(409, "not_set_up", { missing: setup.missing })
  const base = (deps.env ?? settingsEnv()).GITHUB_API_URL?.trim().replace(/\/+$/, "") || API
  const url = new URL(path.startsWith("/search") ? `${base}${path}` : `${base}/repos/${REPOSITORY}${path}`)
  for (const [name, value] of Object.entries(init.query ?? {})) url.searchParams.set(name, value)
  const headers = { Accept: "application/vnd.github+json", Authorization: `Bearer ${setup.token}`, "User-Agent": "VectoBeat-Team", "X-GitHub-Api-Version": "2022-11-28" }
  return (await askService("GitHub", url, { method: init.method, headers, body: init.body }, deps.fetcher)).data
}

export const labelOf = (label: Answer) => ({ name: String(label?.name ?? label ?? ""), color: /^[\da-f]{6}$/i.test(label?.color ?? "") ? String(label.color) : "888888" })

export const rowOf = (issue: Answer) => ({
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
export const plainWords = (value: unknown) =>
  cleanText(value, 100).replace(/[^\p{L}\p{N}\s._#/-]+/gu, " ").split(/\s+/).map((word) => word.replace(/^-+/, "")).filter((word) => word && !/^(or|and|not)$/i.test(word) && !word.includes("/")).join(" ")

export const checkNumber = (value: unknown) => {
  const number = Number(value)
  if (!Number.isInteger(number) || number < 1 || number > 10_000_000) throw new TeamError(404, "not_found")
  return number
}
