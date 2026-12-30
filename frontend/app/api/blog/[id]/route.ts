import { type NextRequest, NextResponse } from "next/server"
import {
  saveBlogPost,
  deleteBlogPost,
  getBlogPostByIdentifier,
  getBlogPosts,
  getBlogReactions,
  getBlogComments,
  type BlogPost,
  type BlogReactionSummary,
  type BlogComment,
} from "@/lib/db"
import { allArticles } from "@/lib/blog/articles"
import { publicArticle } from "@/lib/blog/public"
import { requestLanguage } from "@/lib/email-language"
import { claimedDiscordId, requireTeam } from "@/lib/route-guards"
import { audited } from "@/lib/team/audit"
import { TeamError, teamAnswer } from "@/lib/team/errors"

type RouteParams = { params: Promise<{ id: string }> }

const sanitizeIdentifier = (value: string) => {
  try {
    return decodeURIComponent(value).trim()
  } catch {
    return value.trim()
  }
}

// Staff may read scheduled posts before they go live; the check is optional,
// everyone else gets published posts only.
const callerIsStaff = async (request: NextRequest) => {
  if (!claimedDiscordId(request)) return false
  const guard = await requireTeam(request, "blog", "see")
  return guard.ok
}

/** An article of the plan in the shape of our own ones. */
const plannedPost = async (slug: string, request: NextRequest): Promise<BlogPost | null> => {
  const article = await publicArticle(slug, requestLanguage(request))
  if (!article) return null
  const { title, excerpt, content, author, category, views, publishedAt, image, minutes } = article
  return { id: article.slug, slug: article.slug, title, excerpt, content, author, category, views, publishedAt, updatedAt: publishedAt, image, readTime: `${minutes} min read`, featured: false }
}

export async function GET(request: NextRequest, { params }: RouteParams) {
  const { id } = await params
  const identifier = sanitizeIdentifier(id)
  if (!identifier) {
    return NextResponse.json({ error: "missing identifier" }, { status: 400 })
  }

  const post = await getBlogPostByIdentifier(identifier, { includeScheduled: await callerIsStaff(request) }) ?? await plannedPost(identifier, request)
  if (!post) {
    return NextResponse.json({ error: "not_found" }, { status: 404 })
  }

  const [allPosts, reactions, comments] = await Promise.all([
    getBlogPosts(),
    getBlogReactions(post.slug ?? post.id),
    getBlogComments(post.slug ?? post.id),
  ])

  const relatedPosts = allPosts
    .filter((item) => item.id !== post.id && item.category === post.category)
    .slice(0, 3)

  return NextResponse.json<{
    post: BlogPost
    relatedPosts: BlogPost[]
    reactions: BlogReactionSummary
    comments: BlogComment[]
  }>({
    post,
    relatedPosts,
    reactions,
    comments,
  })
}
export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params
    const identifier = sanitizeIdentifier(id)
    if (!identifier) {
      return NextResponse.json({ error: "missing identifier" }, { status: 400 })
    }

    const { discordId } = await request.json().catch(() => ({}))
    if (!discordId) {
      return NextResponse.json({ error: "discordId is required" }, { status: 400 })
    }

    const guard = await requireTeam(request, "blog", "change", discordId)
    if (!guard.ok) return guard.response

    return teamAnswer(() => audited({ actor: guard, area: "blog", action: "delete_post", target: identifier }, async () => {
      if (!(await deleteBlogPost(identifier))) throw new TeamError(404, "not_found")
      return { success: true }
    }))
  } catch (error) {
    console.error("[VectoBeat] Blog DELETE error:", error)
    return NextResponse.json({ error: "internal_error" }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params
    const identifier = sanitizeIdentifier(id)
    if (!identifier) {
      return NextResponse.json({ error: "missing identifier" }, { status: 400 })
    }

    const body = await request.json()
    const { discordId, ...updates } = body || {}

    if (!discordId) {
      return NextResponse.json({ error: "discordId is required" }, { status: 400 })
    }

    const guard = await requireTeam(request, "blog", "change", discordId)
    if (!guard.ok) return guard.response
    if (allArticles().some((article) => article.slug === updates.slug)) {
      return NextResponse.json({ error: "slug_taken" }, { status: 409 })
    }

    return teamAnswer(() => audited({ actor: guard, area: "blog", action: "save_post", target: identifier }, async () => {
      const post = await saveBlogPost({ id: identifier, ...updates } as any)
      if (!post) throw new TeamError(404, "not_found")
      return { post }
    }))
  } catch (error) {
    console.error("[VectoBeat] Blog PATCH error:", error)
    return NextResponse.json({ error: "internal_error" }, { status: 500 })
  }
}
