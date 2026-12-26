"use client"

import Link from "next/link"
import { Check, Lock } from "lucide-react"
import { usePaymentsEnabled } from "./payments"
import { Block, ViewHeader } from "./ui"
import { T } from "@/components/site/t"
import { PAYMENTS_SOON_COPY } from "@/lib/legal/checkout"
import { LINKS } from "@/lib/site-links"
import { SmartLink } from "@/components/site/smart-link"
import { MEMBERSHIP_TIERS, type MembershipTier } from "@/lib/memberships"
import { SERVER_FEATURE_GROUPS, TIER_SEQUENCE } from "@/lib/server-settings"
import { useLocale, useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

type Subscription = { tier: string; status: string; currentPeriodEnd: string; pricePerMonth: number }

export function PlanView({ tier, subscription, total, dueSoon, onPay }: { tier: MembershipTier; subscription: Subscription | null; total: { plans: number; monthly: number }; dueSoon: boolean; onPay: () => void }) {
  const text = useText()
  const locale = useLocale()
  const paymentsEnabled = usePaymentsEnabled()
  const plan = MEMBERSHIP_TIERS[tier]
  const money = (amount: number) => new Intl.NumberFormat(locale, { style: "currency", currency: "EUR" }).format(amount)
  const renewal = subscription?.currentPeriodEnd ? new Date(subscription.currentPeriodEnd).toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" }) : null

  return (
    <>
      <ViewHeader title={text({ en: "Plan and billing", de: "Plan und Rechnung" })} intro={text({ en: "The plan belongs to this server.", de: "Der Plan gehört zu diesem Server." })} />
      <section className="flex flex-wrap items-end justify-between gap-6 rounded-2xl border border-primary bg-[#1c1108] p-6 sm:p-8">
        <div>
          <p className="font-display text-5xl font-extrabold">{plan.name}</p>
          <p className="mt-2 text-lg text-foreground/75">
            {tier === "free"
              ? text({ en: "Costs nothing and does not end.", de: "Kostet nichts und läuft nicht ab." })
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
              <p data-payments-soon className="self-center font-semibold text-foreground/70">{text(PAYMENTS_SOON_COPY)}</p>
            ))}
        </div>
      </section>
      {total.plans > 1 && <p className="mt-4 text-foreground/65">{text({ en: `Together with your other servers: ${total.plans} plans, ${money(total.monthly)} a month.`, de: `Zusammen mit deinen anderen Servern: ${total.plans} Pläne, ${money(total.monthly)} im Monat.` })}</p>}
      <Block className="mt-5" title={text({ en: "What is included", de: "Was enthalten ist" })}>
        <div className="grid gap-x-10 gap-y-7 md:grid-cols-2">
          {SERVER_FEATURE_GROUPS.map((group) => (
            <div key={group.id}>
              <h3 className="mb-2 font-semibold text-foreground/60">
                <T>{group.title}</T>
              </h3>
              <ul>
                {group.options.map((option) => {
                  const needed = option.minTier ?? "free"
                  const included = TIER_SEQUENCE.indexOf(tier) >= TIER_SEQUENCE.indexOf(needed)
                  return (
                    <li key={option.key} className={cn("flex items-center gap-2.5 border-b border-border/60 py-2 last:border-0", !included && "text-foreground/55")}>
                      {included ? <Check size={17} className="shrink-0 text-primary" /> : <Lock size={15} className="mx-px shrink-0" />}
                      <span className="flex-1">
                        <T>{option.label}</T>
                      </span>
                      {!included && <span className="text-sm">{MEMBERSHIP_TIERS[needed].name}</span>}
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </div>
      </Block>
    </>
  )
}
