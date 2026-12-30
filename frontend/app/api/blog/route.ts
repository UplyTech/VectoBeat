import { type NextRequest, NextResponse } from "next/server"
import { getBlogPosts, saveBlogPost, recordBotActivityEvent } from "@/lib/db"
import { allArticles } from "@/lib/blog/articles"
import { requireTeam } from "@/lib/route-guards"
import { audited } from "@/lib/team/audit"
import { TeamError, teamAnswer } from "@/lib/team/errors"

export async function GET() {
  const posts = await getBlogPosts()
  return NextResponse.json({ posts })
}

export async function POST(request: NextRequest) {
  const body = await request.json()
  const { discordId, ...postInput } = body || {}

  if (!discordId) {
    return NextResponse.json({ error: "discordId is required" }, { status: 400 })
  }

  const guard = await requireTeam(request, "blog", "change", discordId)
  if (!guard.ok) return guard.response

  if (!postInput?.slug || !postInput?.title || !postInput?.content || !postInput?.author) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 })
  }

  // The address belongs to an article of the plan, which would hide this one.
  if (allArticles().some((article) => article.slug === postInput.slug)) {
    return NextResponse.json({ error: "slug_taken" }, { status: 409 })
  }

  return teamAnswer(async () => {
    // Discord and the weekly mail follow by themselves (lib/blog/weekly.ts).
    const post = await audited({ actor: guard, area: "blog", action: "save_post", target: String(postInput.slug) }, async () => {
      const saved = await saveBlogPost(postInput)
      if (!saved) throw new TeamError(503, "no_database")
      return saved
    })
    await recordBotActivityEvent({
      type: "blog.post",
      name: postInput.slug,
      guildId: null,
      success: true,
      metadata: { title: postInput.title, author: postInput.author },
    })
    return { post }
  })
}
