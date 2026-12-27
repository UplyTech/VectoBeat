import { orEmpty } from "@/lib/community/core"
import { readThread } from "@/lib/community/forum"
import { buildPageMetadata } from "@/lib/seo"
import { getText } from "@/lib/ui-language-server"

export async function generateMetadata({ params }: { params: Promise<{ thema: string; thread: string }> }) {
  const { thread: id } = await params
  const [text, thread] = await Promise.all([getText(), orEmpty((async () => readThread(decodeURIComponent(id), null))(), null)])
  if (!thread) return buildPageMetadata({ title: "Forum | VectoBeat", description: "", path: "/forum", noindex: true })
  return buildPageMetadata({ title: `${thread.title} | VectoBeat Forum`, description: (thread.question?.body ?? thread.title).replace(/\s+/g, " ").slice(0, 160), path: `/forum/${thread.slug}/${thread.id}`, language: text.language })
}
