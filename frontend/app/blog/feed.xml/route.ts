import type { NextRequest } from "next/server"
import { publicArticles } from "@/lib/blog/public"
import { siteUrl } from "@/lib/seo"

const LATEST = 30
const xml = (words: string) =>
  // eslint-disable-next-line no-control-regex
  words.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/[<>&"']/g, (sign) => `&#${sign.charCodeAt(0)};`)

/** The blog for feed readers, in English or with ?lang=de in German. */
export async function GET(request: NextRequest) {
  const language = request.nextUrl.searchParams.get("lang") === "de" ? "de" : "en"
  const items = (await publicArticles(language)).slice(0, LATEST).map((article) => {
    const url = xml(new URL(`/blog/${encodeURIComponent(article.slug)}`, siteUrl).toString())
    return `<item><title>${xml(article.title)}</title><link>${url}</link><guid>${url}</guid><pubDate>${new Date(article.publishedAt).toUTCString()}</pubDate><description>${xml(article.excerpt)}</description></item>`
  })
  const about = language === "de" ? "Neue Artikel über Musik auf Discord und über VectoBeat." : "New articles about music on Discord and about VectoBeat."
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>VectoBeat Blog</title><link>${siteUrl}/blog</link><atom:link href="${siteUrl}/blog/feed.xml${language === "de" ? "?lang=de" : ""}" rel="self" type="application/rss+xml"/><description>${xml(about)}</description><language>${language}</language>
${items.join("\n")}
</channel></rss>
`
  return new Response(body, { headers: { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "public, max-age=600" } })
}
