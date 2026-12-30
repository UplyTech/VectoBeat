import type { NextRequest } from "next/server"
import { requireTeam } from "@/lib/route-guards"
import { teamAnswer } from "@/lib/team/errors"
import { listErrors, sentrySetup } from "@/lib/team/sentry"

export async function GET(request: NextRequest) {
  const guard = await requireTeam(request, "errors", "see")
  if (!guard.ok) return guard.response
  const setup = sentrySetup()
  // Not set up is no fault: the page shows what to enter.
  if (!setup.ready) return teamAnswer(async () => ({ errors: [], next: null, missing: setup.missing }))
  const query = request.nextUrl.searchParams
  return teamAnswer(async () => ({ ...(await listErrors({ project: query.get("project"), state: query.get("state"), q: query.get("q"), sort: query.get("sort"), cursor: query.get("cursor") })), missing: [] }))
}
