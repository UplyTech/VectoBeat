import Link from "next/link"
import { Check } from "lucide-react"
import type { ThreadLine } from "@/lib/community/forum"
import { spoken } from "@/lib/community/starter-words"
import { topicWords } from "@/lib/forum-topics"
import { getText } from "@/lib/ui-language-server"

export async function ThreadList({ threads, withTopic = false }: { threads: ThreadLine[]; withTopic?: boolean }) {
  const text = await getText()
  const day = new Intl.DateTimeFormat(text.locale, { dateStyle: "medium" })
  return (
    <ul className="border-t border-border">
      {threads.map((thread) => {
        const topic = topicWords({ slug: thread.slug, title: thread.topic }).title
        return (
          <li key={thread.id} className="border-b border-border">
            <Link href={`/forum/${encodeURIComponent(thread.slug)}/${encodeURIComponent(thread.id)}`} className="group grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-6 py-5">
              <span>
                <span className="block break-words text-xl font-semibold transition-colors group-hover:text-primary">{text(spoken(thread).title)}</span>
                <span className="mt-1 block text-foreground/60">
                  {withTopic && `${typeof topic === "string" ? topic : text(topic)}, `}
                  {day.format(new Date(thread.at))}
                  {thread.status === "pinned" && `, ${text({ en: "pinned", de: "angeheftet" })}`}
                </span>
              </span>
              {thread.status === "resolved" ? (
                <span className="inline-flex items-center gap-1.5 text-primary"><Check size={18} aria-hidden /> {text({ en: "solved", de: "gelöst" })}</span>
              ) : (
                <span className="text-foreground/60">{thread.answers === 1 ? text({ en: "1 answer", de: "1 Antwort" }) : text({ en: `${thread.answers} answers`, de: `${thread.answers} Antworten` })}</span>
              )}
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
