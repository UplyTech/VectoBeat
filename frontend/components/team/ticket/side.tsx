"use client"

/** Parts of the column at the side. */
import type { ReactNode } from "react"
import { Download } from "lucide-react"
import { useLocale } from "@/lib/ui-language"
import { fileSize } from "../parts"

export function FileLink({ href, name, size }: { href: string; name: string; size: number }) {
  const locale = useLocale()
  return (
    <a href={href} download className="mt-2 flex max-w-full items-center gap-2 text-primary hover:underline">
      <Download aria-hidden size={16} className="shrink-0" />
      <span className="truncate">{name}</span>
      <span className="shrink-0 text-foreground/60">{fileSize(size, locale)}</span>
    </a>
  )
}

export const Side = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="grid content-start gap-4 border-t border-border pt-5">
    <h2 className="font-sans text-lg font-semibold tracking-normal">{title}</h2>
    {children}
  </section>
)

export const Field = ({ label, children }: { label: string; children: ReactNode }) => (
  <label className="grid gap-1.5">
    <span className="text-foreground/65">{label}</span>
    {children}
  </label>
)
