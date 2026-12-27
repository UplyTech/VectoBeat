"use client"

import type { ReactNode } from "react"
import Link from "next/link"
import { Lock } from "lucide-react"
import { Skull, type SkullMood } from "@/components/site/skull"
import { T } from "@/components/site/t"
import { PAYMENTS_SOON_COPY } from "@/lib/legal/checkout"
import { MEMBERSHIP_TIERS, type MembershipTier } from "@/lib/memberships"
import { usePaymentsEnabled } from "./payments"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

/** Title of a page inside the panel, with its main action on the right. */
export function ViewHeader({ title, intro, actions }: { title: ReactNode; intro?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-7 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
      <div>
        <h1 className="text-3xl font-extrabold sm:text-4xl">{typeof title === "string" ? <T>{title}</T> : title}</h1>
        {intro && <p className="mt-2 max-w-[64ch] text-foreground/70">{typeof intro === "string" ? <T>{intro}</T> : intro}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2.5">{actions}</div>}
    </header>
  )
}

export function Block({ title, note, actions, children, className }: { title?: ReactNode; note?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-xl border border-border bg-card p-5 sm:p-6", className)}>
      {(title || actions) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            {title && <h2 className="font-sans text-lg font-semibold tracking-normal">{typeof title === "string" ? <T>{title}</T> : title}</h2>}
            {note && <p className="mt-0.5 text-[15px] text-foreground/60">{typeof note === "string" ? <T>{note}</T> : note}</p>}
          </div>
          {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  )
}

export function Switch({ checked, onChange, disabled, label, id, describedBy }: { checked: boolean; onChange: (value: boolean) => void; disabled?: boolean; label: string; id?: string; describedBy?: string }) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      aria-describedby={describedBy}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn("relative h-7 w-12 shrink-0 rounded-full border transition-colors disabled:opacity-45", checked ? "border-primary bg-primary" : "border-border bg-foreground/10")}
    >
      <span className={cn("absolute top-1/2 size-5 -translate-y-1/2 rounded-full transition-[left]", checked ? "left-[23px] bg-[#1a0b02]" : "left-[3px] bg-foreground/70")} />
    </button>
  )
}

/** Shown in place of a function the current plan does not include. */
export function PlanLock({ plan, children }: { plan: MembershipTier; children: ReactNode }) {
  const text = useText()
  const paymentsEnabled = usePaymentsEnabled()
  const name = MEMBERSHIP_TIERS[plan].name
  return (
    <div className="rounded-xl border border-primary/50 bg-[#1c1108] p-6 sm:p-8">
      <p className="flex items-center gap-2 font-semibold text-primary">
        <Lock size={18} /> {text({ en: `Comes with ${name}`, de: `Kommt mit ${name}` })}
      </p>
      <p className="mt-2 max-w-[60ch] text-lg text-foreground/80">{children}</p>
      {plan !== "enterprise" && !paymentsEnabled ? (
        <p data-payments-soon className="mt-5 font-semibold text-foreground/70">{text(PAYMENTS_SOON_COPY)}</p>
      ) : (
        <Link href={plan === "enterprise" ? "/enterprise" : `/pricing#${plan}`} className="btn btn-flow mt-5">
          {plan === "enterprise" ? text({ en: "Ask for a price", de: "Preis anfragen" }) : text({ en: `Upgrade to ${name}`, de: `Auf ${name} wechseln` })}
        </Link>
      )}
    </div>
  )
}

/** Nothing there yet. Where there is something to say about it, the skull sleeps next to it; after a search it looks for it. */
export function Empty({ title, children, action, mood = "sleep" }: { title: ReactNode; children?: ReactNode; action?: ReactNode; mood?: SkullMood }) {
  return (
    <div className="rounded-xl border border-dashed border-border px-6 py-10 text-center">
      {(children || action) && <Skull mood={mood} className="mx-auto mb-3 w-28" />}
      <p className="text-xl font-semibold">{title}</p>
      {children && <p className="mx-auto mt-2 max-w-[52ch] text-foreground/65">{children}</p>}
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  )
}
