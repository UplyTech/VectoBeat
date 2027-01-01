"use client"

import { useEffect, useState } from "react"
import { PlanNoticeProvider } from "@/components/plan-notice"
import { apiClient } from "@/lib/api-client"
import { MEMBERSHIP_TIERS, isMembershipTier, type MembershipTier } from "@/lib/memberships"
import { usePrice } from "@/lib/money"
import { useLocale, useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"
import { authHeaders, storedToken, type SessionData } from "./plans/order-parts"
import { PlanCard } from "./plans/plan-card"
import { OrderDialog } from "./plans/order-dialog"

export { OrderForm } from "./plans/order-form"

const TIERS = Object.keys(MEMBERSHIP_TIERS) as MembershipTier[]

/**
 * The four plans. Starter and Pro open a short order dialog that leads to Stripe.
 * `paymentsEnabled` comes from the server (PAYMENTS_ENABLED, lib/payments.ts).
 * Off (default): both are shown with a note instead of an order button.
 */
export function Plans({ compact = false, paymentsEnabled = false }: { compact?: boolean; paymentsEnabled?: boolean }) {
  const text = useText()
  const [yearly, setYearly] = useState(false)
  const [session, setSession] = useState<SessionData | null>(null)
  const [order, setOrder] = useState<MembershipTier | null>(null)

  useEffect(() => {
    if (compact) return
    apiClient<SessionData>("/api/verify-session", { headers: authHeaders(storedToken()), credentials: "include" })
      .then((data) => data?.authenticated && setSession(data))
      .catch(() => undefined)
  }, [compact])

  const { price, euro, converted, date } = usePrice()
  const locale = useLocale()
  const owned = Math.max(-1, ...(session?.tiers ?? []).map((tier) => (isMembershipTier(tier) ? TIERS.indexOf(tier) : -1)))

  return (
    <PlanNoticeProvider>
      <div role="group" aria-label={text({ en: "Billing period", de: "Abrechnung" })} className="mb-8 inline-flex rounded-lg border border-border bg-card p-1">
        {[false, true].map((value) => (
          <button
            key={String(value)}
            type="button"
            aria-pressed={yearly === value}
            onClick={() => setYearly(value)}
            className={cn("min-h-10 rounded-md px-4 text-base font-semibold transition-colors", yearly === value ? "bg-foreground/12 text-foreground" : "text-foreground/60 hover:text-foreground")}
          >
            {value ? text({ en: "Yearly, 16% off", de: "Jährlich, 16 % günstiger" }) : text({ en: "Monthly", de: "Monatlich" })}
          </button>
        ))}
      </div>

      {/* On phones side by side, the next one looks in from the right. */}
      <div className="relative -mx-5 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-5 px-5 pb-4 sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-4 sm:overflow-visible sm:p-0 lg:grid-cols-4">
        {TIERS.map((id, index) => {
          const tier = MEMBERSHIP_TIERS[id]
          const amount = yearly ? tier.yearlyPrice : tier.monthlyPrice
          const action = cn("btn w-full", tier.highlighted ? "btn-flow" : "btn-line")
          return (
            <PlanCard key={id} id={id} tier={tier} amount={amount} price={price} yearly={yearly} converted={converted} euro={euro} action={action} paymentsEnabled={paymentsEnabled} compact={compact} setOrder={setOrder} owned={owned} index={index} />
          )
        })}
      </div>

      {converted && date && (
        <p className="mt-5 text-base text-foreground/60">
          {text({
            en: `Converted with the European Central Bank's rate of ${new Date(date).toLocaleDateString(locale, { dateStyle: "long", timeZone: "UTC" })}. You pay in euro, your bank may use a slightly different rate.`,
            de: `Umgerechnet mit dem Kurs der Europäischen Zentralbank vom ${new Date(date).toLocaleDateString(locale, { dateStyle: "long", timeZone: "UTC" })}. Bezahlt wird in Euro, deine Bank kann etwas anders umrechnen.`,
          })}
        </p>
      )}

      {order && paymentsEnabled && <OrderDialog tier={order} yearly={yearly} price={euro} session={session} onClose={() => setOrder(null)} />}
    </PlanNoticeProvider>
  )
}
