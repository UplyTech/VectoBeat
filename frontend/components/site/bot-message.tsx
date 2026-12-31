"use client"

import Image from "next/image"
import type { ReactNode } from "react"
import { commandLine } from "@/lib/command-names"
import { useUiLanguage } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

/** A message from the bot as it looks in Discord. */
export function BotMessage({ command, title, children, tint = "#ff8a1e", buttons, className }: { command?: string; title: string; children?: ReactNode; tint?: string; buttons?: string[]; className?: string }) {
  const language = useUiLanguage()
  return (
    <div className={cn("rounded-2xl border border-white/10 bg-[#1b1b20] p-4 text-base shadow-xl shadow-black/50 sm:p-5", className)}>
      {command && (
        <p className="mb-3 flex items-center gap-2 text-sm text-white/60">
          <span className="flex size-6 items-center justify-center rounded-full bg-primary text-sm font-bold text-black">M</span>
          <span className="font-semibold text-primary">Mila</span>
          <span className="rounded bg-[#5865f2]/25 px-1.5 py-0.5 font-medium text-[#c5caff]">{commandLine(command, language)}</span>
        </p>
      )}
      <div className="flex gap-3">
        <Image src="/logo.png" alt="" width={36} height={36} className="size-9 shrink-0 rounded-full" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-white">
            VectoBeat <span className="ml-1 rounded bg-[#5865f2] px-1 py-px align-middle text-sm font-bold">APP</span>
          </p>
          <div className="mt-1.5 rounded-md border-l-4 bg-[#121215] p-3.5 text-white/80" style={{ borderColor: tint }}>
            <p className="font-semibold text-white">{title}</p>
            {children && <div className="mt-2">{children}</div>}
          </div>
          {buttons && (
            <div className="mt-2 flex flex-wrap gap-2">
              {buttons.map((label) => (
                <span key={label} className="rounded-md bg-white/10 px-3 py-1.5 text-sm font-medium text-white">
                  {label}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
