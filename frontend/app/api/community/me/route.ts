import { type NextRequest } from "next/server"
import { updateUserPrivacy } from "@/lib/db"
import { answer, community, CommunityError } from "@/lib/community/core"
import { acceptRules, checkMembership, getMember, saveMember, setMails } from "@/lib/community/members"
import { chooseProfile } from "@/lib/community/profile"
import { RULES_VERSION } from "@/lib/community/rules"
import { leaveTest } from "@/lib/community/testers"
import { requireUser } from "@/lib/route-guards"
import { changed } from "@/lib/site-cache"

const show = (member: Awaited<ReturnType<typeof getMember>>) => ({
  profileAsked: Boolean(member.profileChoiceAt),
  rules: member.rulesVersion >= RULES_VERSION,
  onServer: member.onServer,
  helper: member.helper,
  worldRanking: member.worldRanking,
  achievementMessages: member.achievementMessages,
  discordReplies: member.discordReplies ?? "anonymous",
  mailReplies: Boolean(member.mailReplies),
  mailIdeas: Boolean(member.mailIdeas),
})

export async function GET(request: NextRequest) {
  const guard = await requireUser(request)
  if (!guard.ok) return guard.response
  return answer(async () => show(await getMember(guard.discordId)))
}

/** One decision at a time: rules, profile, mails, ranking, messages, name on Discord answers. */
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null)
  const guard = await requireUser(request, body?.discordId)
  if (!guard.ok) return guard.response
  return answer(async () => {
    const id = guard.discordId
    const on = body?.on === true
    switch (body?.step) {
      case "check-server":
        return show(await checkMembership(id))
      case "rules":
        return show(await acceptRules(id))
      case "profile":
        await chooseProfile(id, on, updateUserPrivacy)
        return show(await getMember(id))
      case "leave-test":
        await leaveTest(id)
        return show(await getMember(id))
      case "mail-replies":
        return show(await setMails(id, { replies: on }))
      case "mail-ideas":
        return show(await setMails(id, { ideas: on }))
      case "world-ranking":
        await saveMember(id, { worldRanking: on })
        changed("community")
        return show(await getMember(id))
      case "achievement-messages":
        return show(await saveMember(id, { achievementMessages: on }))
      case "discord-replies": {
        if (!["name", "anonymous", "none"].includes(body?.value)) throw new CommunityError("invalid_choice")
        if (body.value !== "name") {
          await community().forumPost.updateMany({ where: { authorId: id, source: "discord" }, data: { authorId: null, authorName: null } })
          changed("forum")
        }
        return show(await saveMember(id, { discordReplies: body.value }))
      }
      default:
        throw new CommunityError("unknown_step")
    }
  })
}
