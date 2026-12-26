"use client"

import type { ReactNode } from "react"
import Image from "next/image"
import Link from "next/link"
import { LanguageSwitch } from "@/components/site/language-switch"
import { cn } from "@/lib/utils"

/** Logo, language and nothing else that leads away. */
export function Frame({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip">
      <header className="wrap flex items-center justify-between gap-4 py-6">
        <Link href="/" className="flex items-center gap-2.5" aria-label="VectoBeat">
          <Image src="/logo.png" alt="" width={44} height={44} priority />
          <span className="font-display text-xl font-extrabold">VectoBeat</span>
        </Link>
        <LanguageSwitch />
      </header>
      <main id="main" className="wrap flex flex-1 flex-col pb-10">
        {children}
      </main>
    </div>
  )
}

/** One sentence and what to do about it: sign in, wait, choose. */
export function Notice({ title, children, actions, live }: { title: string; children: ReactNode; actions?: ReactNode; live?: boolean }) {
  return (
    <section className="my-auto max-w-2xl py-10" aria-live={live ? "polite" : undefined}>
      <h1 className="text-4xl font-extrabold sm:text-6xl">{title}</h1>
      <div className="mt-5 text-lg text-foreground/75">{children}</div>
      {actions && <div className="mt-8 flex flex-wrap gap-3">{actions}</div>}
    </section>
  )
}

type ChoiceProps = { name: string; type?: "radio" | "checkbox"; checked: boolean; disabled?: boolean; onChange: () => void; title: ReactNode; note?: ReactNode; art?: ReactNode; className?: string }

/** A large answer. Inside it is a normal radio button or checkbox, so arrow keys and space work. */
export function Choice({ name, type = "radio", checked, disabled, onChange, title, note, art, className }: ChoiceProps) {
  return (
    <label
      className={cn(
        "flex min-h-16 cursor-pointer items-center gap-4 rounded-xl border border-border bg-background/60 px-4 py-3 transition-colors hover:border-foreground/40",
        "has-[:checked]:border-primary has-[:checked]:bg-primary/10 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary",
        disabled && "cursor-default opacity-60 hover:border-border",
        className,
      )}
    >
      {art}
      <span className="min-w-0 flex-1">
        <span className="block text-lg font-semibold leading-snug [overflow-wrap:anywhere]">{title}</span>
        {note && <span className="mt-0.5 block text-[15px] text-foreground/65">{note}</span>}
      </span>
      <input type={type} name={name} checked={checked} disabled={disabled} onChange={onChange} className="size-5 shrink-0 [color-scheme:dark]" />
    </label>
  )
}

export function Progress({ step, total, label }: { step: number; total: number; label: string }) {
  return (
    <div role="progressbar" aria-valuemin={1} aria-valuemax={total} aria-valuenow={step + 1} aria-valuetext={label} aria-label={label} className="flex gap-1.5">
      {Array.from({ length: total }, (_, index) => (
        <span key={index} className={cn("h-1.5 w-10 rounded-full transition-colors", index <= step ? "bg-primary" : "bg-foreground/20")} />
      ))}
    </div>
  )
}
