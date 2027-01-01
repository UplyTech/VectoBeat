import type { MetadataRoute } from "next"
import { publicArticles } from "@/lib/blog/public"
import { publicProfiles as loadProfiles } from "@/lib/public-data"
import { FUNCTIONS } from "@/lib/functions"
import { GUIDE } from "@/lib/guide"
import { LANGUAGE_CODES } from "@/lib/i18n/languages"
import { languagePaths, pathIn } from "@/lib/language-address"
import { siteUrl } from "@/lib/seo"
import { refreshOnline } from "@/lib/translations"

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
  "/licence",
  "/reviews",
  "/translate",
  "/refer",
  "/test",
  "/press",
  "/permissions",
  "/status",
  "/security-patches",
  "/guide",
  ...GUIDE.map((article) => `/guide/${article.slug}`),
]

const full = (path: string) => new URL(path, siteUrl).toString()
type Facts = { lastModified?: Date; priority: number }

const entry = (path: string, facts: Facts): MetadataRoute.Sitemap[number] => ({ url: full(path), changeFrequency: "weekly", ...facts })

/** One entry for each language, and each of them names all the others. */
const inEveryLanguage = (path: string, facts: Facts): MetadataRoute.Sitemap => {
  const languages = Object.fromEntries(Object.entries(languagePaths(path)).map(([code, address]) => [code, full(address)]))
  return LANGUAGE_CODES.map((language) => ({ ...entry(pathIn(path, language), facts), alternates: { languages } }))
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await refreshOnline()
  // No date for these: nobody records when a page last changed, and "now" on every visit would be made up.
  const pages = STATIC_ROUTES.flatMap((path) => inEveryLanguage(path, { priority: path === "/" ? 1 : 0.8 }))

  const articles = (await publicArticles("en")).flatMap((article) => {
    const path = `/blog/${encodeURIComponent(article.slug)}`
    const facts = { lastModified: new Date(article.publishedAt), priority: 0.7 }
    return article.source === "own" ? [entry(path, facts)] : inEveryLanguage(path, facts)
  })

  const profiles = await loadProfiles().catch((error) => {
    console.error("[VectoBeat] Failed to build profile sitemap:", error)
    return []
  })

  return [
    ...pages,
    entry("/technik", { priority: 0.5 }),
    entry("/technik?lang=en", { priority: 0.5 }),
    ...articles,
    ...profiles.map(({ slug, updatedAt }) => entry(`/profile/${slug}`, { lastModified: updatedAt ?? undefined, priority: 0.6 })),
  ]
}
