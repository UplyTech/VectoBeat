import type { UiLanguage } from "./i18n/languages"
import { pathIn } from "./language-address"
import { siteUrl } from "./seo"

/** Structured data for search engines. "<" is escaped, so that no text can close the script. */
export const jsonLd = (data: unknown) => ({ __html: JSON.stringify(data).replace(/</g, "\\u003c") })

export const addressIn = (path: string, language: UiLanguage) => new URL(pathIn(path, language), siteUrl).toString()

/** The way to a page, from the outside in: [["Guide", "/guide"], ["First song", "/guide/first-song"]]. */
export const breadcrumbs = (language: UiLanguage, steps: Array<[name: string, path: string]>) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: steps.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: addressIn(path, language) })),
})

/** Only for questions that stand on the page with their answers. */
export const questionPage = (questions: Array<{ question: string; answer: string }>) => ({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: questions.map(({ question, answer }) => ({ "@type": "Question", name: question, acceptedAnswer: { "@type": "Answer", text: answer } })),
})
