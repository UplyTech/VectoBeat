"use client"

import type { ReactNode } from "react"
import Link from "next/link"
import { Check, Minus } from "lucide-react"
import { hasNoEnd, isGrant } from "@/lib/uplytech/grant-id"
import { usePaymentsEnabled } from "./payments"
import { Block, ViewHeader } from "./ui"
import { useMusicList } from "./use-music"
import { PlanNoticeButton, PlanNoticeProvider } from "@/components/plan-notice"
import { T } from "@/components/site/t"
import { PAYMENTS_SOON_COPY } from "@/lib/legal/checkout"
import { LINKS } from "@/lib/site-links"
import { SmartLink } from "@/components/site/smart-link"
import { MEMBERSHIP_TIERS, type MembershipTier } from "@/lib/memberships"
import { usePrice } from "@/lib/money"
import { useLocale, useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

type Subscription = { id?: string; tier: string; status: string; currentPeriodEnd: string; pricePerMonth: number }

/** The one thing that changes most with the next plan. */
const NEXT: Partial<Record<MembershipTier, { plan: MembershipTier; adds: { en: string; de: string } }>> = {
  free: { plan: "starter", adds: { en: "saved playlists and room for 50,000 songs instead of 100", de: "gespeicherte Playlists und Platz für 50.000 Lieder statt 100" } },
  starter: { plan: "pro", adds: { en: "music on a schedule, and the bot continues by itself when the queue is empty", de: "Musik nach Zeitplan, und der Bot macht von selbst weiter, wenn die Warteschlange leer ist" } },
  pro: { plan: "enterprise", adds: { en: "your own name in the messages and a setup made to fit", de: "deinen eigenen Namen in den Nachrichten und eine Einrichtung nach Maß" } },
}
const PLAYLISTS: Partial<Record<MembershipTier, number>> = { starter: 50 }

export function PlanView({ guildId, tier, subscription, total, dueSoon, onPay }: { guildId: string; tier: MembershipTier; subscription: Subscription | null; total: { plans: number; monthly: number }; dueSoon: boolean; onPay: () => void }) {
  const text = useText()
  const locale = useLocale()
  const paymentsEnabled = usePaymentsEnabled()
  const plan = MEMBERSHIP_TIERS[tier]
  const { value: playlists } = useMusicList<unknown[]>(guildId, "playlists", tier !== "free")
  const { price, euro, converted } = usePrice()
  const renewal = subscription?.currentPeriodEnd ? new Date(subscription.currentPeriodEnd).toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" }) : null
  const next = NEXT[tier]
  const better = next && MEMBERSHIP_TIERS[next.plan]

  const used = (name: string): ReactNode => {
    if (name !== "Saved playlists" || !playlists) return null
    const most = PLAYLISTS[tier]
    return most ? text({ en: `${playlists.length} of ${most} used`, de: `${playlists.length} von ${most} belegt` }) : text({ en: `${playlists.length} saved, no limit`, de: `${playlists.length} gespeichert, ohne Grenze` })
  }

  return (
    <>
      <ViewHeader title={text({ en: "Plan and billing", de: "Plan und Rechnung" })} intro={text({ en: "The plan belongs to this server.", de: "Der Plan gehört zu diesem Server." })} />
      <section className="flex flex-wrap items-end justify-between gap-6 rounded-2xl border border-primary bg-[#2b1459] p-6 sm:p-8">
        <div>
          <p className="font-display text-5xl font-extrabold">{plan.name}</p>
          <p className="mt-2 text-lg text-foreground/75">
            {tier === "free"
              ? text({ en: "Costs nothing and does not end.", de: "Kostet nichts und läuft nicht ab." })
              : renewal && isGrant(subscription?.id)
                ? hasNoEnd(subscription?.currentPeriodEnd) ? text({ en: "From UplyTech. It costs nothing and does not end.", de: "Von UplyTech. Er kostet nichts und läuft nicht ab." }) : text({ en: `From UplyTech, runs until ${renewal} and costs nothing.`, de: `Von UplyTech, läuft bis ${renewal} und kostet nichts.` })
              : renewal
                ? text({ en: `Renews on ${renewal}.`, de: `Verlängert sich am ${renewal}.` })
                : text({ en: "Active", de: "Aktiv" })}
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          {dueSoon && paymentsEnabled && (
            <button type="button" onClick={onPay} className="btn btn-line">
              {text({ en: "Pay now", de: "Jetzt zahlen" })}
            </button>
          )}
          {tier !== "free" && (
            <Link href="/account#billing" className="btn btn-line">
              {text({ en: "Invoices and cancelling", de: "Rechnungen und Kündigung" })}
            </Link>
          )}
          {tier !== "free" && <SmartLink link={LINKS.cancelContracts} className="btn btn-line" />}
          {tier !== "enterprise" &&
            (paymentsEnabled ? (
              <Link href="/pricing" className="btn btn-flow">
                {text({ en: "Change plan", de: "Plan wechseln" })}
              </Link>
            ) : (
              <PlanNoticeProvider>
                <span className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <span data-payments-soon className="text-foreground/70">{text(PAYMENTS_SOON_COPY)}</span>
                  <PlanNoticeButton />
                </span>
              </PlanNoticeProvider>
            ))}
        </div>
      </section>
      {total.plans > 1 && <p className="mt-4 text-foreground/65">{text({ en: `Together with your other servers: ${total.plans} plans, ${euro(total.monthly)} a month.`, de: `Zusammen mit deinen anderen Servern: ${total.plans} Pläne, ${euro(total.monthly)} im Monat.` })}</p>}
      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Block title={text({ en: "What is included", de: "Was enthalten ist" })}>
          <ul>
            {plan.features.map((feature) => {
              const value = used(feature.name) ?? ("value" in feature && feature.value && feature.included ? <T>{feature.value}</T> : null)
              return (
                <li key={feature.name} className={cn("flex flex-wrap items-baseline gap-x-3 border-b border-border/70 py-3 last:border-0", !feature.included && "text-foreground/55")}>
                  {feature.included ? <Check aria-hidden size={18} className="shrink-0 translate-y-0.5 text-primary" /> : <Minus aria-hidden size={18} className="shrink-0 translate-y-0.5" />}
                  <span className="min-w-0 flex-1 basis-44 font-medium">
                    <T>{feature.name}</T>
                    {!feature.included && <span className="font-normal">{text({ en: ", not included", de: ", nicht enthalten" })}</span>}
                  </span>
                  {value && <span className="pl-[30px] text-foreground/70 sm:pl-0">{value}</span>}
                </li>
              )
            })}
          </ul>
        </Block>
        {next && better && (paymentsEnabled || next.plan === "enterprise") && (
          <Block title={text({ en: `With ${better.name} you also get`, de: `Mit ${better.name} kommt dazu` })}>
            <p className="text-lg">{text({ en: `${next.adds.en[0].toUpperCase()}${next.adds.en.slice(1)}.`, de: `${next.adds.de[0].toUpperCase()}${next.adds.de.slice(1)}.` })}</p>
            {better.monthlyPrice !== null && <p className="mt-2 text-foreground/65">{text({ en: `${price(better.monthlyPrice)} a month for this server.`, de: `${price(better.monthlyPrice)} im Monat für diesen Server.` })}{converted && ` ${text({ en: `Billed as ${euro(better.monthlyPrice)}.`, de: `Abgerechnet werden ${euro(better.monthlyPrice)}.` })}`}</p>}
            <Link href={next.plan === "enterprise" ? "/enterprise" : `/pricing#${next.plan}`} className="btn btn-flow mt-5">
              {next.plan === "enterprise" ? text({ en: "Ask for a price", de: "Preis anfragen" }) : text({ en: `Switch to ${better.name}`, de: `Auf ${better.name} wechseln` })}
            </Link>
          </Block>
        )}
      </div>
    </>
  )
}
