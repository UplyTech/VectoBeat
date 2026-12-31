"use client"

import type { ReactNode } from "react"
import { Skull, type SkullMood } from "@/components/site/skull"
import { cn } from "@/lib/utils"

/** When something is wrong: the skull, one dry sentence, and what to do now. */
export function Trouble({ mood = "oops", title, children, actions, className }: { mood?: SkullMood; title: ReactNode; children: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <main className={cn("wrap flex min-h-[86dvh] flex-col justify-center py-20", className)}>
      <div className="grid items-center gap-x-14 gap-y-6 md:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
        <Skull mood={mood} className="w-44 md:w-full" />
        <div>
          <h1 className="max-w-[16ch] text-4xl font-extrabold sm:text-5xl lg:text-6xl">{title}</h1>
          <div className="mt-5 max-w-[54ch] space-y-3 text-lg text-foreground/75">{children}</div>
          {actions && <div className="mt-8 flex flex-wrap gap-3">{actions}</div>}
        </div>
      </div>
    </main>
  )
}
