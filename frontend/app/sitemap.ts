import type { MetadataRoute } from "next"
import { publicArticles } from "@/lib/blog/public"
import { publicProfiles as loadProfiles } from "@/lib/public-data"
import { FUNCTIONS } from "@/lib/functions"
import { GUIDE } from "@/lib/guide"
import { siteUrl } from "@/lib/seo"

const STATIC_ROUTES = [
  "/",
  "/pricing",
  "/features",
  ...FUNCTIONS.map((entry) => `/features/${entry.slug}`),
  "/moods",
  "/playlists",
  "/glossary",
  "/blog",
  "/forum",
  "/ideas",
  "/achievements",
  "/events",
  "/ranking",
  "/about",
  "/roadmap",
  "/changelog",
  "/commands",
  "/support-desk",
  "/developer",
  "/stats",
  "/use-cases/gaming",
  "/use-cases/study",
  "/use-cases/creators",
  "/compare",
  "/enterprise",
  "/reviews",
  "/translate",
  "/refer",
  "/test",
  "/press",
  "/permissions",
  "/status",
  "/guide",
  ...GUIDE.map((article) => `/guide/${article.slug}`),
  "/technik",
  "/favicon.ico",
]

const DISALLOWED = new Set([
  "/api",
  "/control-panel",
  "/control-panel/admin",
  "/two-factor",
  "/welcome",
  "/error",
  "/not-found",
  "/global-error",
  "/privacy",
  "/terms",
  "/imprint",
  "/widerrufsbelehrung",
])

const toEntry = (path: string, lastModified: Date, priority: number): MetadataRoute.Sitemap[number] => ({
  url: new URL(path, siteUrl).toString(),
  lastModified,
  changeFrequency: "weekly",
  priority,
})

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date()

  const staticEntries: MetadataRoute.Sitemap = STATIC_ROUTES.filter((path) => !DISALLOWED.has(path)).map((path) =>
    toEntry(path, now, path === "/" ? 1 : 0.8),
  )

  const blogEntries = (await publicArticles("en")).map((article) => toEntry(`/blog/${encodeURIComponent(article.slug)}`, new Date(article.publishedAt), 0.7))

  const publicProfiles = await loadProfiles().catch((error) => {
    console.error("[VectoBeat] Failed to build profile sitemap:", error)
    return []
  })

  const profileEntries: MetadataRoute.Sitemap = publicProfiles.map(({ slug, updatedAt }) =>
    toEntry(`/profile/${slug}`, updatedAt ?? now, 0.6),
  )

  return [...staticEntries, ...blogEntries, ...profileEntries]
}
