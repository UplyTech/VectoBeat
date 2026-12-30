import type { NextRequest } from "next/server"
import { requireTeam } from "@/lib/route-guards"
import { teamAnswer } from "@/lib/team/errors"
import { exportTranslations } from "@/lib/translations"

/** A complete language file as a download. */
export async function GET(request: NextRequest) {
  const guard = await requireTeam(request, "translations", "see")
  if (!guard.ok) return guard.response
  const language = request.nextUrl.searchParams.get("language")
  const part = request.nextUrl.searchParams.get("part") === "bot" ? "bot" : "website"
  let file = ""
  const response = await teamAnswer(async () => {
    file = `${JSON.stringify(await exportTranslations(language, part), null, 2)}\n`
  })
  if (!response.ok) return response
  // The language is one of ours here, otherwise the export would have refused it.
  return new Response(file, { headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": `attachment; filename="${part}-${language}.json"`, "Cache-Control": "no-store" } })
}
