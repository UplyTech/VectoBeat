import type { NextRequest } from "next/server"
import { bringBack, editArticle, moveArticle, pausePlan, planForTeam, resumePlan, setHour, showNow, skipArticle, startPlan, takeDown, textsForTeam } from "@/lib/blog/plan"
import { getBlogPosts } from "@/lib/db"
import { requireTeam } from "@/lib/route-guards"
import { audited } from "@/lib/team/audit"
import { readBody, TeamError, teamAnswer } from "@/lib/team/errors"

/** The plan and our own articles, or with `slug` the texts of one article of the plan. */
export async function GET(request: NextRequest) {
  const guard = await requireTeam(request, "blog", "see")
  if (!guard.ok) return guard.response
  const slug = request.nextUrl.searchParams.get("slug")
  return teamAnswer(async () => {
    if (slug) return textsForTeam(slug)
    const [plan, posts] = await Promise.all([planForTeam(), getBlogPosts(true)])
    return { plan, posts }
  })
}

type Body = Record<string, unknown>
const STEPS: Record<string, (_body: Body) => Promise<unknown>> = {
  start: () => startPlan(),
  pause: () => pausePlan(),
  resume: () => resumePlan(),
  hour: (body) => setHour(body.hour),
  skip: (body) => skipArticle(body.slug),
  back: (body) => bringBack(body.slug),
  now: (body) => showNow(body.slug),
  hide: (body) => takeDown(body.slug),
  move: (body) => moveArticle(body.slug, body.before),
  edit: (body) => editArticle(body.slug, body.language, body.text),
}

export async function POST(request: NextRequest) {
  const body = await readBody(request)
  const guard = await requireTeam(request, "blog", "change")
  if (!guard.ok) return guard.response
  return teamAnswer(async () => {
    const step = String(body.step ?? "")
    if (!Object.hasOwn(STEPS, step)) throw new TeamError(400, "not_accepted")
    const details: Record<string, string | number> | undefined = step === "hour" ? { hour: Number(body.hour) || 0 } : step === "edit" ? { language: String(body.language).slice(0, 2) } : undefined
    await audited({ actor: guard, area: "blog", action: `blog_${step}`, target: typeof body.slug === "string" ? body.slug : null, details }, () => STEPS[step](body))
  })
}
