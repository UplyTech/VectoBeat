import { publicArticles } from "@/lib/blog/public"
import { FUNCTIONS } from "@/lib/functions"
import { GUIDE } from "@/lib/guide"
import { siteUrl } from "@/lib/seo"
import { LINKS, REPOSITORY_URL, type SiteLink } from "@/lib/site-links"

// The articles change while the website runs.
export const dynamic = "force-dynamic"

const LATEST = 30
const line = (name: string, address: string, about?: string) => `- [${name.replace(/[[\]]/g, "")}](${new URL(address, siteUrl)})${about ? `: ${about.replace(/\s+/g, " ").trim()}` : ""}`
const page = ({ href, label, hint }: SiteLink) => line(label.en, href, hint?.en)
const section = (title: string, lines: string[]) => (lines.length ? `\n## ${title}\n\n${lines.join("\n")}\n` : "")

/** The website in one short text for answer machines (llmstxt.org), made from the same lists as the pages. */
export async function GET() {
  const articles = (await publicArticles("en")).slice(0, LATEST)
  const body = [
    "# VectoBeat\n\n> VectoBeat is a music bot for Discord. It plays music in voice channels, is free to use, has public source code under the Elastic License 2.0 and comes with a control panel in the browser.\n",
    "\nThe website is available in English and German. Add `?lang=de` to an address for German.\n",
    section("Start here", [page(LINKS.features), page(LINKS.commands), page(LINKS.pricing), page(LINKS.compare), page(LINKS.support), line("Source code", REPOSITORY_URL)]),
    section("Guides", GUIDE.map((article) => line(article.title.en, `/guide/${article.slug}`, article.intro.en))),
    section("Features", FUNCTIONS.map((entry) => line(entry.name.en, `/features/${entry.slug}`, entry.intro.en))),
    section("For developers", [line("API and webhooks", "/developer", LINKS.developer.hint?.en), page(LINKS.status)]),
    section("Blog", articles.map((article) => line(article.title, `/blog/${encodeURIComponent(article.slug)}`, article.excerpt))),
    section("Optional", [page(LINKS.glossary), page(LINKS.moods), page(LINKS.playlists), page(LINKS.forum), page(LINKS.about)]),
  ].join("")
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } })
}
