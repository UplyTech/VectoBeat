import { forumTopics } from "@/lib/community/forum-pages"
import { topicWords } from "@/lib/forum-topics"
import type { Words } from "@/lib/i18n/translate"
import { buildPageMetadata } from "@/lib/seo"
import { getText } from "@/lib/ui-language-server"

export async function generateMetadata({ params }: { params: Promise<{ thema: string }> }) {
  const slug = decodeURIComponent((await params).thema)
  const [text, topics] = await Promise.all([getText(), forumTopics()])
  const topic = topics.find((entry) => entry.slug === slug)
  if (!topic) return buildPageMetadata({ title: "Forum | VectoBeat", description: "", path: "/forum", noindex: true })
  const show = (value: string | Words) => (typeof value === "string" ? value : text(value))
  const { title, description } = topicWords(topic)
  return buildPageMetadata({ title: `${show(title)} | VectoBeat Forum`, description: show(description ?? title), path: `/forum/${slug}`, language: text.language })
}
