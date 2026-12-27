import { type NextRequest, NextResponse } from "next/server"
import { answer, CommunityError } from "@/lib/community/core"
import { rightsOf, setHelper } from "@/lib/community/members"
import { openCases, settle } from "@/lib/community/moderation"
import { addWord, listWords, removeWord } from "@/lib/community/word-filter"
import { settleReview, waitingReviews } from "@/lib/reviews"
import { requireUser } from "@/lib/route-guards"

/** Helpers see what waits for a check. The word list and the reviews are for the team. */
export async function GET(request: NextRequest) {
  const guard = await requireUser(request)
  if (!guard.ok) return guard.response
  const { staff, helper } = await rightsOf(guard.discordId)
  if (!helper) return NextResponse.json({ error: "forbidden" }, { status: 403 })
  return answer(async () => ({ staff, cases: await openCases(), words: staff ? await listWords() : [], reviews: staff ? await waitingReviews() : [] }))
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null)
  const guard = await requireUser(request, body?.discordId)
  if (!guard.ok) return guard.response
  const { staff, helper, role } = await rightsOf(guard.discordId)
  if (!helper) return NextResponse.json({ error: "forbidden" }, { status: 403 })
  return answer(async () => {
    if (body?.step === "settle") return settle({ id: guard.discordId, name: guard.user?.displayName || guard.user?.username || "", role: staff ? role : "helper" }, body)
    if (!staff) throw new CommunityError("not_allowed", 403)
    if (body?.step === "word-add") return addWord(body.word)
    if (body?.step === "word-remove") return removeWord(body.word)
    if (body?.step === "review") return settleReview(body.id, body.publish === true, body.reason)
    if (body?.step === "helper" && /^\d{5,20}$/.test(body.person)) return setHelper(body.person, body.on === true)
    throw new CommunityError("unknown_step")
  })
}
