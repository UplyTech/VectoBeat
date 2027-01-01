"use client"

/** Page: plans. */
import { useText } from "@/lib/ui-language"
import Link from "next/link"
import { hasNoEnd, isGrant } from "@/lib/uplytech/grant-id"
import { Block, Empty } from "@/components/panel/ui"
import { SmartLink } from "@/components/site/smart-link"
import { T } from "@/components/site/t"
import { MEMBERSHIP_TIERS, isMembershipTier } from "@/lib/memberships"
import { LINKS } from "@/lib/site-links"
import type { AccountSubscription } from "./types"
import { shouldShowRenewalPrompt } from "./words"
import { buildGuildManageHref } from "./providers"

export const PlansTab = ({
  subscriptions, handleSubscriptionPayment, renewingSubscriptionId, subscriptionsError,
  subscriptionsLoading, formatEuros, formatDate,
}: {
  subscriptions: AccountSubscription[]
  handleSubscriptionPayment: (subscription: AccountSubscription) => Promise<void>
  renewingSubscriptionId: string | null
  subscriptionsError: string | null
  subscriptionsLoading: boolean
  formatEuros: (amount: number) => string
  formatDate: (value?: string | null) => string
}) => {
  const text = useText()

  return (
    <Block
      title={text({ en: "Plans of your servers", de: "Pläne deiner Server" })}
      actions={subscriptions.some((sub) => !isGrant(sub.id)) && (
        <>
          <button type="button" onClick={() => void handleSubscriptionPayment(subscriptions.find((sub) => !isGrant(sub.id)) ?? subscriptions[0])} disabled={renewingSubscriptionId !== null} className="btn btn-sm btn-line disabled:opacity-60">{text({ en: "Payment method and invoices", de: "Zahlungsart und Rechnungen" })}</button>
          <SmartLink link={LINKS.cancelContracts} className="btn btn-sm btn-line" />
        </>
      )}
    >
      {subscriptionsError && <p role="alert" className="mb-4 text-amber-300"><T>{subscriptionsError}</T></p>}
      {subscriptionsLoading ? (
        <p role="status" className="text-foreground/60">{text({ en: "Loading plans …", de: "Pläne werden geladen …" })}</p>
      ) : subscriptions.length === 0 ? (
        <Empty title={text({ en: "No paid plan", de: "Kein bezahlter Plan" })} action={<Link href="/pricing" className="btn btn-line">{text({ en: "See the plans", de: "Pläne ansehen" })}</Link>}>
          {text({ en: "Your servers use the free plan.", de: "Deine Server nutzen den kostenlosen Plan." })}
        </Empty>
      ) : (
        <ul>
          {subscriptions.map((sub) => (
            <li key={sub.id} className="flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-border/70 py-4 first:pt-0 last:border-0 last:pb-0">
              <div className="min-w-0 flex-1 basis-64">
                <p className="truncate text-lg font-semibold">{sub.name}</p>
                <p className="text-foreground/70">
                  {isMembershipTier(sub.tier) ? MEMBERSHIP_TIERS[sub.tier].name : sub.tier}, {isGrant(sub.id) ? text({ en: "a gift from UplyTech", de: "von UplyTech geschenkt" }) : text({ en: `${formatEuros(sub.pricePerMonth)} a month`, de: `${formatEuros(sub.pricePerMonth)} im Monat` })}
                </p>
                <p className={shouldShowRenewalPrompt(sub) && sub.status === "past_due" ? "text-amber-300" : "text-foreground/60"}>
                  {isGrant(sub.id)
                    ? sub.status === "active" ? hasNoEnd(sub.currentPeriodEnd) ? text({ en: "It costs nothing and does not end.", de: "Kostet nichts und läuft nicht ab." }) : text({ en: `Runs until ${formatDate(sub.currentPeriodEnd)} and costs nothing.`, de: `Läuft bis ${formatDate(sub.currentPeriodEnd)} und kostet nichts.` }) : text({ en: "It has ended.", de: "Ist zu Ende." })
                    : sub.status === "past_due"
                      ? text({ en: "The last payment did not work. Your plan goes on for now, please check your payment method.", de: "Die letzte Zahlung hat nicht geklappt. Dein Plan läuft erst einmal weiter, bitte prüfe deine Zahlungsart." })
                      : sub.status === "canceled"
                        ? text({ en: "It has ended.", de: "Ist zu Ende." })
                        : text({ en: `Paid until ${formatDate(sub.currentPeriodEnd)}.`, de: `Bezahlt bis ${formatDate(sub.currentPeriodEnd)}.` })}
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5">
                {!isGrant(sub.id) && <a href={`/api/billing/invoice?subscriptionId=${encodeURIComponent(sub.id)}`} className="btn btn-sm btn-line">{text({ en: "Invoice (PDF)", de: "Rechnung (PDF)" })}</a>}
                <Link href={buildGuildManageHref(sub.discordServerId)} className="btn btn-sm btn-line">{text({ en: "To the server", de: "Zum Server" })}</Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Block>
  )
}
