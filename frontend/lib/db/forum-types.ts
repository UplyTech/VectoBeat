/** The forum, in the form of the website. */

export type ForumCategoryRecord = {
  id: string
  title: string
  description: string | null
  slug: string
  threadCount: number
}

export type ForumThreadRecord = {
  id: string
  categoryId: string
  categorySlug?: string | null
  categoryTitle?: string | null
  title: string
  summary: string | null
  status: string
  authorId: string | null
  authorName: string | null
  tags: string[]
  replies: number
  lastReplyAt: string | null
  createdAt: string
}

export type ForumPostRecord = {
  id: string
  threadId: string
  authorId: string | null
  authorName: string | null
  role: string
  body: string
  createdAt: string
}

export type ForumEventRecord = {
  id: string
  action: string
  entityType: string
  entityId: string
  actorId: string | null
  actorName: string | null
  actorRole: string
  categorySlug: string | null
  threadId: string | null
  metadata: Record<string, any> | null
  createdAt: string
}

export type ForumStats = {
  categories: number
  threads: number
  posts: number
  events24h: number
  posts24h: number
  threads24h: number
  activePosters24h: number
  lastEventAt: string | null
  topCategories: Array<{ title: string; slug: string; threads: number }>
}
