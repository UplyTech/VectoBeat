/** Articles: read. */
import { logError as logDbError } from "../utils/error-handling"
import { mapBlogPost, type BlogPost } from "./blog-rows"
import { getPool } from "./shared"

export const getBlogPosts = async (includeScheduled = false): Promise<BlogPost[]> => {
  try {
    const db = getPool()
    if (!db) return []

    const whereClause = includeScheduled ? undefined : {
      publishedAt: {
        lte: new Date(),
      }
    }

    const posts = await db.blogPost.findMany({
      where: whereClause,
      orderBy: { publishedAt: "desc" },
    })

    return posts.map((row) =>
      mapBlogPost({
        id: row.id,
        slug: row.slug,
        title: row.title,
        excerpt: row.excerpt,
        content: row.content,
        author: row.author,
        category: row.category,
        readTime: row.readTime,
        views: row.views ?? 0,
        featured: row.featured ?? false,
        publishedAt: row.publishedAt,
        updatedAt: row.updatedAt,
        image: row.image,
      }),
    )
  } catch (error) {
    logDbError("[VectoBeat] Failed to load blog posts:", error)
    return []
  }
}

export const incrementBlogPostView = async (identifier: string): Promise<void> => {
  try {
    const db = getPool()
    if (!db) return

    // Views count for published posts only.
    const post = await db.blogPost.findFirst({
      where: {
        OR: [{ id: identifier }, { slug: identifier }],
        publishedAt: { lte: new Date() },
      },
      select: { id: true },
    })

    if (!post) return

    await db.blogPost.update({
      where: { id: post.id },
      data: {
        views: {
          increment: 1,
        },
      },
    })
  } catch (error) {
    logDbError("[VectoBeat] Failed to increment blog post view:", error)
  }
}

/**
 * A post by id or slug. Scheduled posts (publishedAt in the future) are only
 * returned with `includeScheduled`, which callers set for staff only.
 */
export const getBlogPostByIdentifier = async (
  identifier: string,
  options: { includeScheduled?: boolean } = {},
): Promise<BlogPost | null> => {
  try {
    const db = getPool()
    if (!db) {
      return null
    }

    const post = await db.blogPost.findFirst({
      where: {
        OR: [{ id: identifier }, { slug: identifier }],
        ...(options.includeScheduled ? {} : { publishedAt: { lte: new Date() } }),
      },
    })

    if (!post) {
      return null
    }

    return mapBlogPost({
      id: post.id,
      slug: post.slug,
      title: post.title,
      excerpt: post.excerpt,
      content: post.content,
      author: post.author,
      category: post.category,
      readTime: post.readTime,
      views: post.views ?? 0,
      featured: post.featured ?? false,
      publishedAt: post.publishedAt,
      updatedAt: post.updatedAt,
      image: post.image,
    })
  } catch (error) {
    logDbError("[VectoBeat] Failed to load blog post:", error)
    return null
  }
}
