import { NextResponse, type NextRequest } from "next/server"
import { requireTeam } from "@/lib/route-guards"
import { isSameOriginRequest } from "@/lib/same-origin"
import { readBody, teamAnswer } from "@/lib/team/errors"
import { createIssue, githubSetup, listIssues, listLabels } from "@/lib/team/github"

export async function GET(request: NextRequest) {
  const guard = await requireTeam(request, "github", "see")
  if (!guard.ok) return guard.response
  const setup = githubSetup()
  if (!setup.ready) return teamAnswer(async () => ({ items: [], page: 0, pages: 1, labels: [], missing: setup.missing }))
  const query = request.nextUrl.searchParams
  return teamAnswer(async () => {
    const [list, labels] = await Promise.all([
      listIssues({ show: query.get("show"), state: query.get("state"), label: query.get("label"), q: query.get("q"), page: Number(query.get("page")) }),
      listLabels(),
    ])
    return { ...list, labels, missing: [] }
  })
}

/** A new task. Support may open one from a ticket, so the finer check is in createIssue. */
export async function POST(request: NextRequest) {
  const body = await readBody(request)
  const guard = await requireTeam(request, "github", "see", body.discordId)
  if (!guard.ok) return guard.response
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "forbidden" }, { status: 403 })
  return teamAnswer(() => createIssue({ actor: guard, role: guard.role, title: body.title, body: body.text, labels: body.labels, ticket: body.ticket, error: body.error }))
}
