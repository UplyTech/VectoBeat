"use client"

import { Check, Copy } from "lucide-react"
import { useState } from "react"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

/** Code with a copy button. Long lines scroll inside the block, not the page. */
export function CodeBlock({ code, title, copy = true, className }: { code: string; title: string; copy?: boolean; className?: string }) {
  const text = useText()
  const [copied, setCopied] = useState(false)

  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    } catch {
      setCopied(false)
    }
  }

  return (
    <figure className={cn("min-w-0 overflow-hidden rounded-lg border border-border bg-card", className)}>
      <figcaption className="flex min-h-12 items-center justify-between gap-3 border-b border-border py-1 pl-4 pr-1.5 text-[15px] text-foreground/70">
        <span className="min-w-0 break-words">{title}</span>
        {copy && (
          <button type="button" onClick={() => void onCopy()} aria-label={text({ en: `Copy: ${title}`, de: `Kopieren: ${title}` })} className="btn btn-sm btn-quiet shrink-0">
            {copied ? <Check size={16} /> : <Copy size={16} />}
            <span aria-live="polite">{copied ? text({ en: "Copied", de: "Kopiert" }) : text({ en: "Copy", de: "Kopieren" })}</span>
          </button>
        )}
      </figcaption>
      {/* Focusable, so the keyboard can scroll it too. */}
      <pre tabIndex={0} aria-label={title} className="overflow-x-auto p-4 font-mono text-sm leading-relaxed text-foreground/90 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary">
        <code>{code}</code>
      </pre>
    </figure>
  )
}
