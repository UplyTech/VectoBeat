"use client"

/** Lines and headings. */
import type { ReactNode } from "react"

/** A line of a list: what it is, something smaller below, and what can be done on the right. */
export function Line({ title, children, side }: { title: ReactNode; children?: ReactNode; side?: ReactNode }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 border-t border-border/70 py-4">
      <div className="min-w-0 flex-1 basis-64">
        <p className="break-words font-semibold">{title}</p>
        {children && <div className="mt-0.5 break-words text-foreground/65">{children}</div>}
      </div>
      {side && <div className="flex flex-wrap items-center gap-2.5">{side}</div>}
    </li>
  )
}

export const Heading = ({ children }: { children: ReactNode }) => <h2 className="mb-3 mt-10 font-sans text-xl font-semibold tracking-normal first:mt-0">{children}</h2>

export const Labelled = ({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) => (
  <label className="grid content-start gap-1.5">
    <span className="font-medium">{label}</span>
    {children}
    {hint && <span className="text-foreground/60">{hint}</span>}
  </label>
)
