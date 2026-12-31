import { NextResponse, type NextRequest } from "next/server"
import {
  getForumStats,
  listForumCategories,
  listForumEvents,
  listForumPosts,
  listForumThreads,
  deleteForumThread,
  deleteForumPost,
} from "@/lib/db"
import { requireTeam } from "@/lib/route-guards"
import { addStarters, startersLeft } from "@/lib/community/starters"
import { auditTeam } from "@/lib/team/audit"
import { teamAnswer } from "@/lib/team/errors"

export async function GET(request: NextRequest) {
  const discordId = request.nextUrl.searchParams.get("discordId")
  const categorySlug = request.nextUrl.searchParams.get("category") ?? undefined
  const threadId = request.nextUrl.searchParams.get("threadId") ?? undefined

  if (!discordId) {
    return NextResponse.json({ error: "discordId_required" }, { status: 400 })
  }

  const guard = await requireTeam(request, "forum", "see", discordId)
  if (!guard.ok) return guard.response

  try {
    const [stats, categories, threads, events, posts, startersWaiting] = await Promise.all([
      getForumStats(),
      listForumCategories(),
      listForumThreads(categorySlug || undefined),
      listForumEvents(50, categorySlug ? { categorySlug } : undefined),
      threadId ? listForumPosts(threadId) : Promise.resolve([]),
      startersLeft(),
    ])

    return NextResponse.json({
      stats,
      categories,
      threads,
      events,
      posts,
      startersWaiting,
    })
  } catch (error) {
    console.error("[VectoBeat] Failed to load admin forum data:", error)
    return NextResponse.json({ error: "unavailable" }, { status: 500 })
  }
}

/** The first questions and ideas of the team. What is already there stays as it is. */
export async function POST(request: NextRequest) {
  const guard = await requireTeam(request, "forum", "change")
  if (!guard.ok) return guard.response
  return teamAnswer(() => addStarters({ actor: guard }))
}

export async function DELETE(request: NextRequest) {
  const threadId = request.nextUrl.searchParams.get("threadId")
  const postId = request.nextUrl.searchParams.get("postId")

  if (!threadId && !postId) {
    return NextResponse.json({ error: "threadId or postId required" }, { status: 400 })
  }

  const guard = await requireTeam(request, "forum", "change")
  if (!guard.ok) return guard.response
  await auditTeam(guard, "forum", "delete_post", threadId || postId)

  try {
    if (threadId) {
      const ok = await deleteForumThread(threadId)
      if (!ok) return NextResponse.json({ error: "delete_failed" }, { status: 500 })
      return NextResponse.json({ success: true, threadId })
    }
    if (postId) {
      const ok = await deleteForumPost(postId)
      if (!ok) return NextResponse.json({ error: "delete_failed" }, { status: 500 })
      return NextResponse.json({ success: true, postId })
    }
  } catch (error) {
    console.error("[VectoBeat] Failed to delete forum entity:", error)
    return NextResponse.json({ error: "delete_failed" }, { status: 500 })
  }
}
