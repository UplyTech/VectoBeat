import type { UiLanguage } from "@/lib/i18n/languages"
import { community, orEmpty, type Db } from "@/lib/community/core"
import { siteUrl } from "@/lib/seo"
import { sharePictureUrl } from "@/lib/share-picture"
import { remembered } from "@/lib/site-cache"
import { allArticles, articleLanguage, minutesOf, type Article, type ArticleText } from "./articles"
import { entriesOf, plannedTimes, planSettings, textOf, type Row } from "./plan"

/** What visitors see: the articles of the plan and those written in the team area (blog_posts), as one list. */
export type PublicArticle = ArticleText & {
  slug: string
  category: string
  author: string
  picture: string | null
  music: Article["music"]
  long: boolean
  minutes: number
  publishedAt: string
  views: number
  image: string | null
  source: "plan" | "own"
}

const fromPlan = (row: Row, language: UiLanguage): PublicArticle[] => {
  const article = allArticles().find((entry) => entry.slug === row.slug)
  if (!article || !row.publishedAt) return []
  const text = textOf({ edited: row.edited, article }, articleLanguage(language))
  const { slug, category, author, picture, music, long } = article
  return [{ slug, ...text, category, author, picture, music, long, minutes: minutesOf(text.content), publishedAt: row.publishedAt.toISOString(), views: row.views, image: null, source: "plan" }]
}

type OwnRow = { id: string; slug: string; title: string; excerpt: string | null; content: string; author: string; category: string | null; image: string | null; views: number; publishedAt: Date }
const fromOwn = (row: OwnRow): PublicArticle => ({
  slug: row.slug || row.id,
  title: row.title,
  excerpt: row.excerpt ?? "",
  content: row.content,
  category: row.category || "General",
  author: row.author,
  picture: null,
  music: null,
  long: false,
  minutes: minutesOf(row.content),
  publishedAt: row.publishedAt.toISOString(),
  views: row.views ?? 0,
  image: row.image ?? null,
  source: "own",
})

/** Everything that is out, the latest first. Fails when the database is away. */
export const loadArticles = async (language: UiLanguage, db: Db = community(), now = new Date()): Promise<PublicArticle[]> => {
  const [planned, own]: [Row[], OwnRow[]] = await Promise.all([db.blogPlan.findMany({ where: { state: "out" } }), db.blogPost.findMany({ where: { publishedAt: { lte: now } } })])
  return [...planned.flatMap((row) => fromPlan(row, language)), ...own.map(fromOwn)].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
}

/** One article by its address, those of our own also by their ID. */
export const loadArticle = async (slug: string, language: UiLanguage, db: Db = community(), now = new Date()): Promise<PublicArticle | null> => {
  const planned: Row | null = await db.blogPlan.findFirst({ where: { slug, state: "out" } })
  if (planned) return fromPlan(planned, language)[0] ?? null
  const own: OwnRow | null = await db.blogPost.findFirst({ where: { OR: [{ slug }, { id: slug }], publishedAt: { lte: now } } })
  return own && fromOwn(own)
}

export type UpcomingArticle = { slug: string; title: string; picture: string; at: string | null }
/** The next articles that wait. None while the plan does not run. */
export const loadUpcoming = async (language: UiLanguage, count: number, db: Db = community(), now = new Date()): Promise<UpcomingArticle[]> => {
  const [settings, entries] = [await planSettings(db, now), await entriesOf(db)]
  const planned = plannedTimes(settings, entries)
  return entries.filter((entry) => planned.has(entry.slug)).slice(0, count).map((entry) => ({ slug: entry.slug, title: textOf(entry, articleLanguage(language)).title, picture: entry.article.picture, at: planned.get(entry.slug)?.toISOString() ?? null }))
}

const keptArticles = remembered("blog", "articles", (language: UiLanguage) => loadArticles(language))
const keptArticle = remembered("blog", "article", (slug: string, language: UiLanguage) => loadArticle(slug, language))
const keptUpcoming = remembered("blog", "upcoming", (language: UiLanguage, count: number) => loadUpcoming(language, count))
/** For the pages. Without a database there is simply nothing to read. */
export const publicArticles = (language: UiLanguage) => orEmpty(keptArticles(language), [])
export const publicArticle = (slug: string, language: UiLanguage) => orEmpty(keptArticle(slug, language), null)

export const upcomingArticles = (language: UiLanguage, count: number) => orEmpty(keptUpcoming(language, count), [])

/** True if it was an article of the plan. */
export const countView = async (slug: string, db: Db = community()): Promise<boolean> => (await db.blogPlan.updateMany({ where: { slug, state: "out" }, data: { views: { increment: 1 } } })).count > 0

/** For the message on our Discord server, which has its own language. */
export const articleForDiscord = async (slug: string, db: Db = community(), now = new Date()) => {
  const [en, de] = [await loadArticle(slug, "en", db, now), await loadArticle(slug, "de", db, now)]
  if (!en || !de) return null
  const path = `/blog/${encodeURIComponent(en.slug)}`
  const words = ({ title, excerpt, image }: PublicArticle) => ({ title, excerpt, picture: new URL(image || sharePictureUrl(path, title), siteUrl).toString() })
  return { path, texts: { en: words(en), de: words(de) } }
}
