import type { MetadataRoute } from "next"
import { siteUrl } from "@/lib/seo"

/**
 * One rule for everybody, also for the crawlers of answer machines: what a visitor may read without
 * an account may be found everywhere (docs/seo.md). Pages with "noindex" are not listed here,
 * because a crawler has to open a page to see that it should leave it out.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      // Pictures for link previews and avatars of public profiles, and the texts of languages other than German and English.
      allow: ["/", "/api/share-picture", "/api/profile/", "/api/i18n/"],
      disallow: "/api/",
    },
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  }
}
