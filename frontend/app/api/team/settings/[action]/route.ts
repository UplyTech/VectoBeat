import type { NextRequest } from "next/server"
import { confirmSettings, leaveSettings, requireSettings } from "@/lib/settings/access"
import { applySettings, backUpSettings, restoreSettings, testSettings, undoSettings } from "@/lib/settings/service"
import { readBody, TeamError, teamAnswer } from "@/lib/team/errors"

type Input = Record<string, unknown>
type Guard = Extract<Awaited<ReturnType<typeof requireSettings>>, { ok: true }>["guard"]
/** `points` out of a hundred per minute: what reaches other services or costs time is allowed less often. */
const ACTIONS: Record<string, { points: number; run: (_guard: Guard, _body: Input) => Promise<unknown> }> = {
  apply: { points: 5, run: (guard, body) => applySettings(guard, body.stamp) },
  undo: { points: 5, run: (guard, body) => undoSettings(guard, body.version) },
  test: { points: 15, run: (guard, body) => testSettings(guard, body.area) },
  backup: { points: 20, run: (guard, body) => backUpSettings(guard, body.password) },
  restore: { points: 20, run: (guard, body) => restoreSettings(guard, body.file, body.password) },
  leave: { points: 1, run: (guard) => leaveSettings(guard.sessionHash) },
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ action: string }> }) {
  const { action } = await params
  const body = await readBody(request)
  if (action === "confirm") return teamAnswer(() => confirmSettings(request, body))
  const wanted = Object.hasOwn(ACTIONS, action) ? ACTIONS[action] : null
  const access = await requireSettings(request, "change", { discordId: body.discordId, points: wanted?.points })
  if (!access.ok) return access.response
  return teamAnswer(() => {
    if (!wanted) throw new TeamError(404, "not_found")
    return wanted.run(access.guard, body)
  })
}
