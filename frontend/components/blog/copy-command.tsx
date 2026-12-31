"use client"

import { useState } from "react"
import { Check, Copy } from "lucide-react"
import { commandLine } from "@/lib/command-names"
import { useText, useUiLanguage } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

/** A command as it looks in Discord, with its name in the reader's language and the English one small below. One tap copies it. */
export function CopyCommand({ command, short }: { command: string; /** One line each on phones, for commands with a long link. */ short?: boolean }) {
  const text = useText()
  const line = commandLine(command, useUiLanguage())
  const [done, setDone] = useState(false)
  const copy = () =>
    void navigator.clipboard.writeText(line).then(() => {
      setDone(true)
      window.setTimeout(() => setDone(false), 2000)
    }, () => undefined)
  return (
    <button type="button" onClick={copy} className="group flex min-h-14 w-full items-center justify-between gap-4 rounded-lg bg-[#232428] px-5 py-3 text-left text-white">
      <span className="min-w-0">
        <code className={cn("block font-mono text-[1.02rem] [overflow-wrap:anywhere]", short && "max-sm:truncate")}>{line}</code>
        {line !== command && <code lang="en" className={cn("block font-mono text-sm text-white/65 [overflow-wrap:anywhere]", short && "max-sm:truncate")}>{command}</code>}
      </span>
      <span aria-live="polite" className="flex shrink-0 items-center gap-2 text-base text-white/70 group-hover:text-white">{done ? <Check aria-hidden size={18} /> : <Copy aria-hidden size={18} />}{done ? text({ en: "Copied", de: "Kopiert" }) : <span className="max-sm:sr-only">{text({ en: "Copy", de: "Kopieren" })}</span>}</span>
    </button>
  )
}
