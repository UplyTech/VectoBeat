import type { NextRequest } from "next/server"
import { requireSettings } from "@/lib/settings/access"
import { forgetDraft, keepDraft, settingsPage } from "@/lib/settings/service"
import { readBody, teamAnswer } from "@/lib/team/errors"

/** The settings of VectoBeat (docs/settings.md). Every request needs the role and a confirmed 2FA code. */
export async function GET(request: NextRequest) {
  const access = await requireSettings(request, "see")
  if (!access.ok) return access.response
  return teamAnswer(() => settingsPage(access.guard, access.until!))
}

/** Prepares changes. Nothing counts before "apply". */
export async function PATCH(request: NextRequest) {
  const body = await readBody(request)
  const access = await requireSettings(request, "change", { discordId: body.discordId })
  if (!access.ok) return access.response
  return teamAnswer(async () => {
    await keepDraft(access.guard, body.changes)
    return settingsPage(access.guard, access.until!)
  })
}

export async function DELETE(request: NextRequest) {
  const body = await readBody(request)
  const access = await requireSettings(request, "change", { discordId: body.discordId })
  if (!access.ok) return access.response
  return teamAnswer(async () => {
    await forgetDraft(access.guard, body.key)
    return settingsPage(access.guard, access.until!)
  })
}
