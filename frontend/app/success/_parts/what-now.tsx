"use client"

/** What happens next, and the facts. */
import { useText } from "@/lib/ui-language"
import { T } from "@/components/site/t"
import { Check } from "lucide-react"

export const WhatNow = ({ planPerks, loading, error, facts }: {
  planPerks: string[]
  loading: boolean
  error: string | null
  facts: { label: string; value: string }[]
}) => {
  const text = useText()

  return (
    <section className="wrap grid gap-x-14 gap-y-12 lg:grid-cols-2">
      <div>
        <h2 className="text-3xl font-extrabold sm:text-4xl">{text({ en: "New for you", de: "Neu für dich" })}</h2>
        <ul className="mt-6 space-y-3 text-lg">
          {planPerks.map((perk) => (
            <li key={perk} className="flex gap-3">
              <Check size={22} className="mt-0.5 shrink-0 text-primary" />
              <span>
                <T>{perk}</T>
              </span>
            </li>
          ))}
        </ul>
      </div>
      <div>
        <h2 className="text-3xl font-extrabold sm:text-4xl">{text({ en: "Your order", de: "Deine Buchung" })}</h2>
        {loading && <p className="mt-4 text-foreground/60">{text({ en: "Asking Stripe …", de: "Stripe wird gefragt …" })}</p>}
        {error && (
          <p role="alert" className="mt-4 text-amber-300">
            <T>{error}</T>
          </p>
        )}
        <dl className="mt-6 border-t border-border">
          {facts.map((fact) => (
            <div key={fact.label} className="flex flex-wrap justify-between gap-x-6 border-b border-border py-3.5 text-lg">
              <dt className="text-foreground/65">{fact.label}</dt>
              <dd className="min-w-0 break-words font-semibold">
                <T>{fact.value}</T>
              </dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-foreground/60">{text({ en: "You can cancel at any time under Plan and billing.", de: "Kündigen kannst du jederzeit unter Plan und Rechnung." })}</p>
        <p className="mt-2 text-foreground/60">{text({ en: "The contract confirmation with our terms and the withdrawal notice comes by email.", de: "Die Vertragsbestätigung mit unseren AGB und der Widerrufsbelehrung kommt per E-Mail." })}</p>
      </div>
    </section>
  )
}
