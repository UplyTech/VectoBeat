/** What the tests "blog-plan" share. */
import { createFakePrisma, type Row } from "../fake-prisma"
import type { Article } from "../../lib/blog/articles"

const files = require("@/lib/blog/articles") as Record<string, unknown>
export const plan = require("@/lib/blog/plan") as typeof import("../../lib/blog/plan")
export const open = require("@/lib/blog/public") as typeof import("../../lib/blog/public")
export const weekly = require("@/lib/blog/weekly") as typeof import("../../lib/blog/weekly")
export const { fromBot } = require("@/lib/community/discord-bridge") as typeof import("../../lib/community/discord-bridge")
export const { addComment } = require("@/lib/community/comments") as typeof import("../../lib/community/comments")
const { CommunityError } = require("@/lib/community/core") as typeof import("../../lib/community/core")

const article = (slug: string, order: number): Article => {
  const text = (language: string) => ({ title: `${slug} ${language}`, excerpt: `About ${slug}`, content: "Text" })
  return { slug, order, category: "music", author: "team", long: false, picture: "radio", music: null, needs: null, texts: { de: text("de"), en: text("en") } }
}

files.allArticles = () => ["one", "two", "three", "four"].map((slug, index) => article(slug, index + 1))

// Friday, 1 January 2027, 10:00 in Berlin.
export const START = new Date("2027-01-01T09:00:00Z")

export const at = (iso: string) => new Date(iso)

export const world = () => {
  const all: Record<string, Row[]> = { blogPlan: [], blogPost: [], communityOutbox: [], newsletterCampaign: [], filterWord: [] }
  const fake = createFakePrisma(all, { blogPlan: { edited: null, views: 0, publishedAt: null }, communityOutbox: { tries: 0, nextAt: new Date(0), createdAt: new Date(0) } })
  // Like Prisma, a record that was read does not change when somebody writes afterwards.
  const settings = { ...fake.blogPlanSettings, findUnique: async (query: Row) => structuredClone(await fake.blogPlanSettings.findUnique(query)) }
  return { all, db: new Proxy(fake, { get: (target, name: string) => (name === "blogPlanSettings" ? settings : target[name]) }) }
}

export const out = (all: Record<string, Row[]>) => all.blogPlan.filter((row) => row.state === "out").map((row) => row.slug)
export const code = (wanted: string) => (error: unknown) => error instanceof CommunityError && error.code === wanted
export const own = (slug: string, publishedAt: string): Row => ({ id: `id-${slug}`, slug, title: slug, excerpt: null, content: "Text", author: "Tim", category: null, image: "/uploads/a.png", views: 3, publishedAt: at(publishedAt), announcedAt: null })
