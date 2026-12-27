import { type NextRequest, NextResponse } from "next/server"
import { getBlogPostByIdentifier, getBlogPosts, saveBlogPost, recordBotActivityEvent } from "@/lib/db"
import { sendBlogPostAnnouncement } from "@/lib/email-notifications"
import { requireTeam } from "@/lib/route-guards"
import { auditTeam } from "@/lib/team/audit"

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
  await auditTeam(guard, "blog", "save_post", String(postInput?.slug ?? ""))

  if (!postInput?.slug || !postInput?.title || !postInput?.content || !postInput?.author) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 })
  }

  const existing = await getBlogPostByIdentifier(postInput.slug, { includeScheduled: true })
  const post = await saveBlogPost(postInput)
  await recordBotActivityEvent({
    type: "blog.post",
    name: postInput.slug,
    guildId: null,
    success: true,
    metadata: { title: postInput.title, author: postInput.author },
  })
  if (post && !existing) {
    try {
      void sendBlogPostAnnouncement({
        postTitle: post.title,
        slug: post.slug ?? post.id,
        excerpt: post.excerpt || undefined,
      })
    } catch (error) {
      console.error("[VectoBeat] Failed to dispatch blog announcement:", error)
    }
  }
  return NextResponse.json({ post })
}
