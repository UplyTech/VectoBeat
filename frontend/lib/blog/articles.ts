import fs from "node:fs"
import path from "node:path"
import { SCENES } from "@/components/blog/scenes"
import type { BlogAuthor, BlogCategory, BlogMusic } from "@/components/blog/types"
import type { UiLanguage } from "@/lib/i18n/languages"
import { logError } from "@/lib/utils/error-handling"

/**
 * The series of articles, one folder each in content/blog. When they come out is decided in plan.ts.
 * What a folder contains is described in docs/blog.md and checked by tests/blog-articles.test.ts.
 */
export const ARTICLE_LANGUAGES = ["de", "en"] as const
export type ArticleLanguage = (typeof ARTICLE_LANGUAGES)[number]
export type ArticleText = { title: string; excerpt: string; content: string }
export type Article = {
  slug: string
  order: number
  category: BlogCategory
  author: BlogAuthor
  long: boolean
  picture: string
  music: BlogMusic | null
  needs: "starter" | "pro" | null
  texts: Record<ArticleLanguage, ArticleText>
}

export const EXCERPT_LIMIT = 160
export const TITLE_LIMIT = 180
const SHOTS = ["player", "playlists", "party", "quiz", "karaoke", "stats", "dj", "schedule", "commands", "welcome", "phone", "member", "share", "history", "look", "automation"]
const CHOICES: Array<[keyof Article, readonly unknown[]]> = [
  ["category", ["evenings", "server", "music", "vectobeat"]],
  ["author", ["team", "skull"]],
  ["long", [true, false]],
  ["picture", Object.keys(SCENES)],
  ["music", ["lofi", "synthwave", "house", "rock", null]],
  ["needs", ["starter", "pro", null]],
]
const PICTURES: Record<string, readonly string[]> = { shot: SHOTS, scene: Object.keys(SCENES) }

export const articleLanguage = (language: UiLanguage): ArticleLanguage => (language === "de" ? "de" : "en")

/** Minutes of reading, 200 words each. Code does not count. */
export const minutesOf = (content: string) => {
  const words = content.replace(/```[\s\S]*?```/g, " ").replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1").split(/\s+/).filter((word) => /\p{L}/u.test(word)).length
  return Math.max(1, Math.round(words / 200))
}

/** "# Title", the short text in the next line, an empty line, the article. */
const readText = (source: string): ArticleText => {
  const [first = "", excerpt = "", gap = "", ...rest] = source.replace(/^\uFEFF/, "").replaceAll("\r\n", "\n").split("\n")
  const title = /^# (.+)$/.exec(first)?.[1].trim() ?? ""
  const content = rest.join("\n").trim()
  if (!title) throw new Error("the first line has to be \"# Title\"")
  if (title.length > TITLE_LIMIT) throw new Error(`the title is longer than ${TITLE_LIMIT} characters`)
  if (!excerpt.trim() || gap.trim()) throw new Error("the second line has to be the short text, the third one empty")
  if (excerpt.trim().length > EXCERPT_LIMIT) throw new Error(`the short text is longer than ${EXCERPT_LIMIT} characters`)
  if (!content) throw new Error("the text is missing")
  for (const [, kind, id] of content.matchAll(/!\[[^\]]*\]\((shot|scene):([^)]*)\)/g)) if (!PICTURES[kind].includes(id)) throw new Error(`there is no picture ${kind}:${id}`)
  return { title, excerpt: excerpt.trim(), content }
}

const readArticle = (folder: string, slug: string): Article => {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || slug.length > 80) throw new Error("the name of the folder may only have small letters, digits and hyphens")
  const index = JSON.parse(fs.readFileSync(path.join(folder, "index.json"), "utf8"))
  if (!Number.isInteger(index.order) || index.order < 1) throw new Error("index.json: order has to be a number from 1")
  for (const [field, allowed] of CHOICES) if (!allowed.includes(index[field])) throw new Error(`index.json: ${field} cannot be ${JSON.stringify(index[field])}`)
  const texts = {} as Article["texts"]
  for (const language of ARTICLE_LANGUAGES) {
    try {
      texts[language] = readText(fs.readFileSync(path.join(folder, `${language}.md`), "utf8"))
    } catch (error) {
      throw new Error(`${language}.md: ${error instanceof Error ? error.message : error}`)
    }
  }
  const { order, category, author, long, picture, music, needs } = index
  return { slug, order, category, author, long, picture, music, needs, texts }
}

/** All articles in their order. A broken one is left out and named in `problems`, the others still work. */
export const readArticles = (root = path.join(process.cwd(), "content", "blog")) => {
  const articles: Article[] = []
  const problems: string[] = []
  const slugs = fs.existsSync(root) ? fs.readdirSync(root, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name) : []
  for (const slug of slugs) {
    try {
      const article = readArticle(path.join(root, slug), slug)
      const twin = articles.find((entry) => entry.order === article.order)
      if (twin) problems.push(`${slug}: ${twin.slug} already has place ${article.order}`)
      articles.push(article)
    } catch (error) {
      problems.push(`${slug}: ${error instanceof Error ? error.message : error}`)
    }
  }
  return { articles: articles.sort((a, b) => a.order - b.order || a.slug.localeCompare(b.slug)), problems }
}

let kept: Article[] | null = null
/** The files do not change while the website runs. On a developer's machine they do. */
export const allArticles = (): Article[] => {
  if (kept) return kept
  const { articles, problems } = readArticles()
  if (process.env.NODE_ENV !== "production") return articles
  if (problems.length) logError("[VectoBeat] Blog articles left out:", problems.join("; "))
  return (kept = articles)
}

/** An article as its files say it, in one language. Changes of the team are added in plan.ts. */
export const articleOf = (slug: string, language: UiLanguage) => {
  const article = allArticles().find((entry) => entry.slug === slug)
  if (!article) return null
  const { texts, ...rest } = article
  const text = texts[articleLanguage(language)]
  return { ...rest, ...text, minutes: minutesOf(text.content) }
}
