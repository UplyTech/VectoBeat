"use client"

import Link from "next/link"
import { Check, ChevronDown, X } from "lucide-react"
import { BOT_PERMISSIONS, NOT_ASKED } from "@/lib/bot-permissions"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

/** Sits under the invite button: what the bot may do, and what it never asks for. */
export function Rights({ className }: { className?: string }) {
  const text = useText()
  const main = BOT_PERMISSIONS.slice(0, 5)
  return (
    <details className={cn("group max-w-xl", className)}>
      <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-2 text-foreground/75 hover:text-foreground [&::-webkit-details-marker]:hidden">
        <Check size={18} className="text-emerald-400" aria-hidden />
        {text({ en: "No administrator rights. See what it may do", de: "Keine Administrator-Rechte. Sieh, was er darf" })}
        <ChevronDown size={18} aria-hidden className="transition-transform group-open:rotate-180" />
      </summary>
      <div className="mt-2 grid gap-x-10 gap-y-5 rounded-xl border border-border bg-background/70 p-5 sm:grid-cols-2">
        <ul className="space-y-1.5" aria-label={text({ en: "It may", de: "Das darf er" })}>
          {main.map((right) => (
            <li key={right.name.en} className="flex gap-2.5"><Check size={18} aria-hidden className="mt-1 shrink-0 text-emerald-400" />{text(right.name)}</li>
          ))}
        </ul>
        <ul className="space-y-1.5 text-foreground/70" aria-label={text({ en: "It may not", de: "Das darf er nicht" })}>
          {text(NOT_ASKED).map((right) => (
            <li key={right} className="flex gap-2.5"><X size={18} aria-hidden className="mt-1 shrink-0 text-red-400" />{right}</li>
          ))}
        </ul>
        <Link href="/permissions" className="text-primary underline underline-offset-4 sm:col-span-2">{text({ en: "Every right with its reason", de: "Jedes Recht mit Begründung" })}</Link>
      </div>
    </details>
  )
}
