import type { UiLanguage } from "@/lib/i18n/languages"
import { buildPageMetadata } from "@/lib/seo"

export function defaultBlogPostMetadata(slug: string) {
  return buildPageMetadata({
    title: "Blog Post Not Found",
    description: "This blog post could not be found.",
    path: `/blog/${slug}`,
    noindex: true,
  })
}

export function buildBlogPostMetadata({
  title,
  excerpt,
  slug,
  image,
  language,
  publishedAt,
  oneLanguage,
}: {
  title: string
  excerpt: string
  slug: string
  image: string | null
  language: UiLanguage
  publishedAt: string
  /** Articles of the team area are written in one language. */
  oneLanguage: boolean
}) {
  const imageObj = image ? { url: image, alt: title } : undefined

  return buildPageMetadata({
    title: `${title} | VectoBeat Blog`,
    description: excerpt,
    path: `/blog/${slug}`,
    image: imageObj,
    language,
    publishedAt,
    oneLanguage,
  })
}
