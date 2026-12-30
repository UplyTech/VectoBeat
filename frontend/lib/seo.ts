import type { Metadata } from "next"
import { localeOf, type UiLanguage } from "./i18n/languages"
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
}

export const buildPageMetadata = ({
  title,
  description,
  path = "/",
  image,
  noindex = false,
  keywords = [],
  language,
}: SeoOptions): Metadata => {
  const canonical = new URL(path, siteUrl).toString()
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
    alternates: { canonical },
    robots: noindex ? { index: false, follow: false } : undefined,
    keywords: keywords.length ? keywords : undefined,
    openGraph: {
      title,
      description,
      url: canonical,
      siteName: "VectoBeat",
      type: "website",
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
