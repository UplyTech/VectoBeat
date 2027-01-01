/** Articles: write and delete. */
import { changed } from "../site-cache"
import { Prisma } from "@prisma/client"
import { logError as logDbError } from "../utils/error-handling"
import { isInstanceOf } from "../prisma"
import { calculateReadTime, mapBlogPost, type BlogPost, type BlogPostRow } from "./blog-rows"
import { getPool } from "./shared"

interface BlogPostInput {
  id?: string
  slug: string
  title: string
  excerpt?: string
  content: string
  author: string
  category?: string
  featured?: boolean
  image?: string | null
  publishedAt?: Date | string | null
}

const normalizeExcerpt = (excerpt?: string | null): string | null => {
  if (!excerpt) return null
  const trimmed = excerpt.trim()
  const MAX_LENGTH = 190
  if (trimmed.length <= MAX_LENGTH) return trimmed
  return `${trimmed.slice(0, MAX_LENGTH - 3).trimEnd()}...`
}

export const saveBlogPost = async (input: BlogPostInput): Promise<BlogPost | null> => {
  try {
    const db = getPool()
    if (!db) return null

    const computedReadTime = calculateReadTime(input.content)
    const baseData = {
      title: input.title,
      excerpt: normalizeExcerpt(input.excerpt),
      content: input.content,
      author: input.author,
      category: input.category || null,
      readTime: computedReadTime,
      featured: input.featured ?? false,
      image: input.image || null,
    }

    let record: BlogPostRow | null = null

    if (input.id) {
      try {
        const updateData: any = {
          slug: input.slug,
          ...baseData,
        }
        if (input.publishedAt) {
          updateData.publishedAt = typeof input.publishedAt === "string" ? new Date(input.publishedAt) : input.publishedAt
        }

        const updated = await db.blogPost.update({
          where: { id: input.id },
          data: updateData,
        })
        record = {
          id: updated.id,
          slug: updated.slug,
          title: updated.title,
          excerpt: updated.excerpt,
          content: updated.content,
          author: updated.author,
          category: updated.category,
          readTime: updated.readTime,
          views: updated.views,
          featured: updated.featured,
          publishedAt: updated.publishedAt,
          updatedAt: updated.updatedAt,
          image: updated.image,
        }
      } catch (error) {
        if (!(isInstanceOf(error, Prisma.PrismaClientKnownRequestError) && (error as any).code === "P2025")) {
          throw error
        }
      }
    }

    if (!record) {
      const created = await db.blogPost.upsert({
        where: { slug: input.slug },
        update: {
          title: baseData.title,
          excerpt: baseData.excerpt,
          content: baseData.content,
          author: baseData.author,
          category: baseData.category,
          readTime: baseData.readTime,
          featured: baseData.featured,
          image: baseData.image,
        },
        create: {
          id: input.id,
          slug: input.slug,
          ...baseData,
          publishedAt: input.publishedAt ? (typeof input.publishedAt === "string" ? new Date(input.publishedAt) : input.publishedAt) : new Date(),
        },
      })

      record = {
        id: created.id,
        slug: created.slug,
        title: created.title,
        excerpt: created.excerpt,
        content: created.content,
        author: created.author,
        category: created.category,
        readTime: created.readTime,
        views: created.views,
        featured: created.featured,
        publishedAt: created.publishedAt,
        updatedAt: created.updatedAt,
        image: created.image,
      }
    }

    changed("blog")
    return record ? mapBlogPost(record) : null
  } catch (error) {
    logDbError("[VectoBeat] Failed to save blog post:", error)
    return null
  }
}

export const deleteBlogPost = async (identifier: string) => {
  try {
    const db = getPool()
    if (!db) return false

    const result = await db.blogPost.deleteMany({
      where: {
        OR: [{ id: identifier }, { slug: identifier }],
      },
    })

    changed("blog")
    return result.count > 0
  } catch (error) {
    logDbError("[VectoBeat] Failed to delete blog post:", error)
    return false
  }
}
