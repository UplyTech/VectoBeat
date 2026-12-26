"use client"

import { useState } from "react"
import { Check, Copy } from "lucide-react"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

/** Copies an address of this site, or a finished text, and says so on the button. */
export function CopyLink({ path, content, label, className = "btn btn-sm btn-line" }: { path?: string; content?: string; label: string; className?: string }) {
  const text = useText()
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle")
  const value = () => content ?? `${window.location.origin}${path}`
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value())
      setState("copied")
    } catch {
      setState("failed")
    }
    window.setTimeout(() => setState("idle"), 6000)
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-3" role="status">
      <button type="button" onClick={() => void copy()} className={cn(className)}>
        {state === "copied" ? <Check size={16} /> : <Copy size={16} />} {state === "copied" ? text({ en: "Copied", de: "Kopiert" }) : label}
      </button>
      {state === "failed" && <code className="select-all break-all font-mono text-sm text-foreground/80">{value()}</code>}
    </span>
  )
}
