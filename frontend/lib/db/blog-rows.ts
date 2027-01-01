/** Articles in the form of the website. */

export const calculateReadTime = (content: string | null | undefined) => {
  if (!content) {
    return "1 min read"
  }
  const limitedContent = content.length > 20000 ? content.slice(0, 20000) : content
  const plain = limitedContent
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`[^`]*`/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[#>*_~]/g, " ")
  const words = plain.trim().split(/\s+/).filter(Boolean).length
  const minutes = Math.max(1, Math.round(words / 200))
  return `${minutes} min read`
}

export interface BlogPost {
  id: string
  slug: string
  title: string
  excerpt: string
  content: string
  author: string
  category: string
  readTime: string | null
  views: number
  featured: boolean
  publishedAt: string
  updatedAt: string
  image?: string | null
}

export type BlogReactionType = "up" | "down"

export interface BlogReactionSummary {
  up: number
  down: number
}

export interface BlogComment {
  id: string
  postId: string
  authorId: string
  author: string
  body: string
  createdAt: string
}

export interface BlogPostRow {
  id: string
  slug: string
  title: string
  excerpt: string | null
  content: string
  author: string
  category: string | null
  readTime: string | null
  views: number
  featured: boolean
  publishedAt: Date
  updatedAt: Date
  image: string | null
}

export const emptyReactions: BlogReactionSummary = { up: 0, down: 0 }

interface BlogCommentRow {
  id: string
  postIdentifier: string
  authorId: string
  author: string
  body: string
  createdAt: Date
}

export const mapBlogPost = (row: BlogPostRow): BlogPost => ({
  id: row.id,
  slug: row.slug,
  title: row.title,
  excerpt: row.excerpt || "",
  content: row.content,
  author: row.author,
  category: row.category || "General",
  readTime: calculateReadTime(row.content),
  views: row.views ?? 0,
  featured: row.featured ?? false,
  publishedAt: row.publishedAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
  image: row.image,
})

export const mapBlogComment = (row: BlogCommentRow): BlogComment => ({
  id: row.id,
  postId: row.postIdentifier,
  authorId: row.authorId,
  author: row.author,
  body: row.body,
  createdAt: row.createdAt.toISOString(),
})
