/** What the pages need of an article. lib/blog/articles.ts delivers it. */
export type BlogCategory = "evenings" | "server" | "music" | "vectobeat"
export type BlogAuthor = "team" | "skull"
export type BlogMusic = "lofi" | "synthwave" | "house" | "rock"
export type ArticleCard = {
  slug: string
  title: string
  excerpt: string
  category: BlogCategory | string
  author: BlogAuthor | string
  picture: string | null
  image?: string | null
  minutes: number
  publishedAt: string
}
