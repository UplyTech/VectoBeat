"use client"

import { useState } from "react"
import { Check, Copy } from "lucide-react"
import { useText } from "@/lib/ui-language"

/** A command as it looks in Discord. One tap copies it. */
export function CopyCommand({ command }: { command: string }) {
  const text = useText()
  const [done, setDone] = useState(false)
  const copy = () =>
    void navigator.clipboard.writeText(command).then(() => {
      setDone(true)
      window.setTimeout(() => setDone(false), 2000)
    }, () => undefined)
  return (
    <button type="button" onClick={copy} aria-label={text({ en: `Copy ${command}`, de: `${command} kopieren` })} className="group flex min-h-14 w-full items-center justify-between gap-4 rounded-lg bg-[#232428] px-5 py-3 text-left text-white">
      <code className="min-w-0 font-mono text-[1.02rem] [overflow-wrap:anywhere]">{command}</code>
      <span aria-live="polite" className="flex shrink-0 items-center gap-2 text-base text-white/70 group-hover:text-white">{done ? <Check aria-hidden size={18} /> : <Copy aria-hidden size={18} />}{done ? text({ en: "Copied", de: "Kopiert" }) : <span className="max-sm:sr-only">{text({ en: "Copy", de: "Kopieren" })}</span>}</span>
    </button>
  )
}
