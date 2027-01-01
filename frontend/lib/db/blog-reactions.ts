/** Thumbs and comments below articles. */
import { logError as logDbError } from "../utils/error-handling"
import { emptyReactions, mapBlogComment, type BlogReactionSummary, type BlogReactionType, type BlogComment } from "./blog-rows"
import { getPool } from "./shared"

export const getBlogReactions = async (postIdentifier: string): Promise<BlogReactionSummary> => {
  try {
    const db = getPool()
    if (!db) return emptyReactions

    const rows = await db.blogReaction.findMany({
      where: { postIdentifier },
    })

    return rows.reduce<BlogReactionSummary>(
      (acc, row) => ({
        ...acc,
        [row.reaction]: row.count,
      }),
      { ...emptyReactions },
    )
  } catch (error) {
    logDbError("[VectoBeat] Failed to load blog reactions:", error)
    return emptyReactions
  }
}

export const getBlogReactionForUser = async (postIdentifier: string, authorId: string): Promise<BlogReactionType | null> => {
  try {
    const db = getPool()
    if (!db) return null

    const vote = await db.blogReactionVote.findUnique({
      where: {
        blog_reaction_votes_post_identifier_author_id_key: {
          postIdentifier,
          authorId,
        },
      },
      select: { reaction: true },
    })
    return vote?.reaction ?? null
  } catch (error) {
    logDbError("[VectoBeat] Failed to load blog reaction vote:", error)
    return null
  }
}

export const recordBlogReaction = async (
  postIdentifier: string,
  authorId: string,
  reaction: BlogReactionType,
): Promise<{ summary: BlogReactionSummary; alreadyReacted: boolean; userReaction: BlogReactionType | null }> => {
  try {
    const db = getPool()
    if (!db) {
      return { summary: emptyReactions, alreadyReacted: false, userReaction: null }
    }

    const existing = await db.blogReactionVote.findUnique({
      where: {
        blog_reaction_votes_post_identifier_author_id_key: {
          postIdentifier,
          authorId,
        },
      },
    })

    if (existing) {
      const summary = await getBlogReactions(postIdentifier)
      return { summary, alreadyReacted: true, userReaction: existing.reaction }
    }

    await db.$transaction(async (tx) => {
      await tx.blogReactionVote.create({
        data: {
          postIdentifier,
          authorId,
          reaction,
        },
      })

      await tx.blogReaction.upsert({
        where: {
          blog_reactions_post_identifier_reaction_key: {
            postIdentifier,
            reaction,
          },
        },
        update: { count: { increment: 1 } },
        create: {
          postIdentifier,
          reaction,
          count: 1,
        },
      })
    })

    const summary = await getBlogReactions(postIdentifier)
    return { summary, alreadyReacted: false, userReaction: reaction }
  } catch (error) {
    logDbError("[VectoBeat] Failed to add blog reaction:", error)
    return { summary: emptyReactions, alreadyReacted: false, userReaction: null }
  }
}

export const getBlogComments = async (postIdentifier: string): Promise<BlogComment[]> => {
  try {
    const db = getPool()
    if (!db) return []

    const comments = await db.blogComment.findMany({
      where: { postIdentifier, visibility: "public" },
      orderBy: { createdAt: "desc" },
      take: 200,
    })

    return comments.map((row) =>
      mapBlogComment({
        id: row.id,
        postIdentifier: row.postIdentifier,
        authorId: row.authorId,
        author: row.author,
        body: row.body,
        createdAt: row.createdAt,
      }),
    )
  } catch (error) {
    logDbError("[VectoBeat] Failed to load blog comments:", error)
    return []
  }
}
