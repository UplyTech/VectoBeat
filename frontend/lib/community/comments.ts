import { clean, community, CommunityError, type Db } from "./core"
import { visibilityFor } from "./word-filter"

export type ArticleComment = { id: string; author: string; body: string; createdAt: string; mine: boolean }

/** Comments below an article, the latest first. */
export const listComments = async (article: string, viewerId: string | null, db: Db = community()): Promise<ArticleComment[]> =>
  (await db.blogComment.findMany({ where: { postIdentifier: article, visibility: "public" }, orderBy: { createdAt: "desc" }, take: 200 })).map(
    (row: { id: string; author: string; authorId: string; body: string; createdAt: Date }) => ({ id: row.id, author: row.author, body: row.body, createdAt: row.createdAt.toISOString(), mine: row.authorId === viewerId }),
  )

/** The name comes from the account, never from the request: otherwise anybody could write as the team. */
export const addComment = async (article: string, person: { id: string; name: string }, input: unknown, db: Db = community()): Promise<{ comment: ArticleComment | null; held: boolean }> => {
  const body = clean(input, 2000)
  if (body.length < 2) throw new CommunityError("body_too_short")
  const post = (await db.blogPlan.findFirst({ where: { slug: article, state: "out" } })) ?? await db.blogPost.findFirst({ where: { OR: [{ slug: article }, { id: article }] } })
  if (!post) throw new CommunityError("text_missing", 404)
  const visibility = await visibilityFor([body], db)
  const row = await db.blogComment.create({ data: { postIdentifier: post.slug, authorId: person.id, author: clean(person.name, 120) || "Discord", body, visibility } })
  return { held: visibility === "held", comment: visibility === "public" ? { id: row.id, author: row.author, body, createdAt: (row.createdAt ?? new Date()).toISOString(), mine: true } : null }
}

export const deleteComment = async (id: unknown, personId: string, db: Db = community()) => {
  const { count } = await db.blogComment.deleteMany({ where: { id: clean(id, 64), authorId: personId } })
  if (!count) throw new CommunityError("not_allowed", 403)
}
