/** Reads one issue or pull request. */
import type { Answer, ServiceDeps } from "./service"
import { ask, checkNumber, rowOf } from "./github-client"
import { listLabels } from "./github-shared"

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
