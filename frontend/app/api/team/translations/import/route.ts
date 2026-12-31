import type { NextRequest } from "next/server"
import { requireTeam } from "@/lib/route-guards"
import { readBody, TeamError, teamAnswer } from "@/lib/team/errors"
import { importDrafts } from "@/lib/translations"

const LARGEST = 4_000_000

/** Drafts from a language file, or the ones that came with this version. Nothing of it is shown before somebody has checked it. */
export async function POST(request: NextRequest) {
  const tooLarge = Number(request.headers.get("content-length")) > LARGEST
  const body = tooLarge ? {} : await readBody(request)
  const guard = await requireTeam(request, "translations", "change", body.discordId)
  if (!guard.ok) return guard.response
  return teamAnswer(() => {
    if (tooLarge) throw new TeamError(413, "file_too_large")
    return importDrafts({ actor: guard, language: body.language, texts: body.texts, prepared: body.prepared === true })
  })
}
