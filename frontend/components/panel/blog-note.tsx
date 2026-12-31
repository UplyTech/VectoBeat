"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { X } from "lucide-react"
import { usePanelRequest } from "./use-panel-request"
import { useText, useUiLanguage } from "@/lib/ui-language"

const SEEN_KEY = "panel_blog_seen"
/** After two weeks an article is no news any more. */
const NEW_MS = 14 * 86_400_000

/** One line about the newest article, until it was opened or closed. */
export function BlogNote() {
  const text = useText()
  const language = useUiLanguage()
  const ask = usePanelRequest()
  const [article, setArticle] = useState<{ slug: string; title: string; publishedAt: string } | null>(null)
  useEffect(() => {
    let here = true
    ask<{ article: typeof article }>("/api/blog/latest", { data: { lang: language } }).then(({ article: latest }) => {
      if (!here || !latest || Date.now() - Date.parse(latest.publishedAt) > NEW_MS) return
      try {
        if (window.localStorage.getItem(SEEN_KEY) === latest.slug) return
      } catch {
        // Storage blocked: better no hint than one that never goes away.
        return
      }
      setArticle(latest)
    }, () => undefined)
    return () => void (here = false)
  }, [ask, language])
  if (!article) return null
  const seen = () => {
    setArticle(null)
    try {
      window.localStorage.setItem(SEEN_KEY, article.slug)
    } catch {
      // Storage full: it comes once more after a reload.
    }
  }
  return (
    <p className="-mt-3 mb-6 flex items-center gap-3">
      <span className="shrink-0 rounded-full bg-primary px-2.5 py-0.5 text-sm font-semibold text-[#1a0b02]">{text({ en: "New", de: "Neu" })}</span>
      <Link href={`/blog/${encodeURIComponent(article.slug)}`} target="_blank" onClick={seen} className="min-w-0 truncate font-medium hover:text-primary hover:underline">{text({ en: "On the blog:", de: "Im Blog:" })} {article.title}</Link>
      <button type="button" onClick={seen} aria-label={text({ en: "Hide this hint", de: "Hinweis ausblenden" })} className="flex size-11 shrink-0 items-center justify-center rounded-lg text-foreground/60 hover:text-foreground sm:size-9"><X aria-hidden size={17} /></button>
    </p>
  )
}
