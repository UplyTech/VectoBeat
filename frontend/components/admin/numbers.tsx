"use client"

import type { ReactNode } from "react"
import { T } from "@/components/site/t"
import { useLocale } from "@/lib/ui-language"

export type NumberItem = { label: string; value: ReactNode; detail?: string }

/** A row of figures without boxes around them. */
export function Numbers({ items }: { items: NumberItem[] }) {
  const locale = useLocale()
  return (
    <dl className="flex flex-wrap gap-x-12 gap-y-5">
      {items.map((item) => (
        <div key={item.label} className="flex flex-col-reverse">
          <dt className="text-foreground/65"><T>{item.label}</T></dt>
          <dd className="font-display text-3xl font-extrabold tabular-nums">{typeof item.value === "number" ? item.value.toLocaleString(locale) : item.value}</dd>
        </div>
      ))}
    </dl>
  )
}
