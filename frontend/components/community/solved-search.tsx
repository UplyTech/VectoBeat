"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Search } from "lucide-react"
import { apiClient } from "@/lib/api-client"
import type { ThreadLine } from "@/lib/community/forum"
import { useText } from "@/lib/ui-language"

/** Solved questions from the forum that fit the words. Waits until somebody stops typing. */
export const useSolved = (query: string) => {
  const [found, setFound] = useState<{ query: string; threads: ThreadLine[] }>({ query: "", threads: [] })
  const words = query.trim()
  useEffect(() => {
    if (words.length < 3) return
    let stale = false
    const timer = window.setTimeout(() => {
      apiClient<{ threads: ThreadLine[] }>(`/api/forum/search?q=${encodeURIComponent(words)}`)
        .then(({ threads }) => !stale && setFound({ query: words, threads }))
        .catch(() => !stale && setFound({ query: words, threads: [] }))
    }, 250)
    return () => {
      stale = true
      window.clearTimeout(timer)
    }
  }, [words])
  // Until the new answer is here the old one stays, so that nothing jumps.
  return { threads: words.length < 3 ? [] : found.threads, ready: words.length >= 3 && found.query === words }
}

export function SolvedThreads({ threads }: { threads: ThreadLine[] }) {
  const text = useText()
  return (
    <ul className="space-y-5">
      {threads.map((thread) => (
        <li key={thread.id}>
          <Link href={`/forum/${thread.slug}/${thread.id}`} className="group block">
            <span className="block text-xl font-semibold group-hover:text-primary">{thread.title}</span>
            <span className="mt-1 line-clamp-2 text-foreground/70">{text({ en: "What helped: ", de: "Das hat geholfen: " })}{thread.solution}</span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

export function ForumSearch() {
  const text = useText()
  const [query, setQuery] = useState("")
  const { threads, ready } = useSolved(query)
  return (
    <div className="mt-8 max-w-2xl">
      <label className="relative block">
        <span className="sr-only">{text({ en: "Search solved questions", de: "Gelöste Fragen durchsuchen" })}</span>
        <Search aria-hidden size={22} className="absolute left-4 top-1/2 -translate-y-1/2 text-foreground/55" />
        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} maxLength={100} className="field min-h-14 pl-12 text-lg" placeholder={text({ en: "Has somebody asked this before?", de: "Hat das schon mal jemand gefragt?" })} />
      </label>
      <div aria-live="polite" className="mt-5 empty:hidden">
        {threads.length > 0 ? <SolvedThreads threads={threads} /> : ready && <p className="text-foreground/75">{text({ en: "Not solved here yet. Ask it below.", de: "Hier noch nicht gelöst. Frag unten einfach." })}</p>}
      </div>
    </div>
  )
}
