import type { Metadata } from "next"
import { localeOf, type UiLanguage } from "./i18n/languages"
import { languagePaths, pathIn } from "./language-address"
import { sharePictureUrl } from "./share-picture"

export const siteUrl = "https://vectobeat.uplytech.de"

type SeoOptions = {
  title: string
  description: string
  path?: string
  image?: {
    url: string
    alt?: string
    width?: number
    height?: number
  }
  noindex?: boolean
  keywords?: string[]
  /** Language of title and description, for link previews. */
  language?: UiLanguage
  /** Texts of members stand there in one language only, so there is nothing to choose for a search engine. */
  oneLanguage?: boolean
  /** hreflang of a page with its own rule, instead of `?lang=`. */
  languages?: Record<string, string>
  /** Makes the page an article: when it came out. */
  publishedAt?: string
}

const full = (path: string) => new URL(path, siteUrl).toString()

export const buildPageMetadata = ({
  title,
  description,
  path = "/",
  image,
  noindex = false,
  keywords = [],
  language,
  oneLanguage = false,
  languages,
  publishedAt,
}: SeoOptions): Metadata => {
  // A page names the address of the language it is shown in, and the addresses of all others.
  const canonical = full(noindex || oneLanguage || languages ? path : pathIn(path, language))
  const versions = noindex || oneLanguage ? undefined : (languages ?? (language && languagePaths(path)))
  const ogImage = image || {
    url: sharePictureUrl(path, title),
    width: 1200,
    height: 630,
    alt: title,
  }

  return {
    // Every title already names VectoBeat, so the "%s | VectoBeat" of the root layout must not be added.
    title: { absolute: title },
    description,
    alternates: { canonical, languages: versions && Object.fromEntries(Object.entries(versions).map(([code, address]) => [code, full(address)])) },
    robots: noindex ? { index: false, follow: false } : undefined,
    keywords: keywords.length ? keywords : undefined,
    openGraph: {
      title,
      description,
      url: canonical,
      siteName: "VectoBeat",
      ...(publishedAt ? { type: "article" as const, publishedTime: publishedAt } : { type: "website" as const }),
      locale: language && localeOf(language).replace("-", "_"),
      images: [ogImage],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage.url],
      creator: "@vectobeat",
    },
  }
}
