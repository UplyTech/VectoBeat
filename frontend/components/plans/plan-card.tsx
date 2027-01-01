"use client"

/** One plan with its price and its button. */
import type { Dispatch, SetStateAction } from "react"
import Link from "next/link"
import { Check, Minus } from "lucide-react"
import { PlanNoticeButton } from "@/components/plan-notice"
import { T } from "@/components/site/t"
import { DISCORD_BOT_INVITE_URL } from "@/lib/config"
import { PAYMENTS_SOON_COPY } from "@/lib/legal/checkout"
import { PRICE_ON_REQUEST_LABEL, isSelfServiceTier } from "@/lib/memberships"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"
import type { Tier } from "./shared"
import { PAPER } from "./order-parts"

export const PlanCard = ({ id, tier, amount, price, yearly, converted, euro, action, paymentsEnabled, compact, setOrder, owned, index }: {
  id: "free" | "starter" | "pro" | "enterprise"
  tier: Tier
  amount: number | null
  price: (euro: number) => string
  yearly: boolean
  converted: boolean
  euro: (euro: number) => string
  action: string
  paymentsEnabled: boolean
  compact: boolean
  setOrder: Dispatch<SetStateAction<"free" | "starter" | "pro" | "enterprise" | null>>
  owned: number
  index: number
}) => {
  const text = useText()

  return (
    <article id={id} className={cn("flex w-[80vw] max-w-[340px] shrink-0 scroll-mt-24 snap-start flex-col p-6 sm:w-auto sm:max-w-none shadow-[0_18px_44px_rgba(8,2,20,.4)]", PAPER[id])}>
      <div className="flex min-h-7 items-center justify-between gap-2">
        <h3 className="font-display text-3xl font-extrabold">{tier.name}</h3>
        {tier.highlighted && <span className="bg-[#1a0b02] px-2.5 py-1 text-sm font-bold text-white">{text({ en: "Recommended", de: "Empfohlen" })}</span>}
      </div>
      <p className="mt-4 min-h-[4.6rem]">
        <span className={cn("block font-display font-extrabold leading-none", amount === null ? "pt-2.5 text-[1.7rem]" : "text-[2.6rem]")}>{amount === null ? <T>{PRICE_ON_REQUEST_LABEL}</T> : price(amount)}</span>
        {Boolean(amount) && <span className="mt-1.5 block text-foreground/80">{yearly ? text({ en: "a year", de: "im Jahr" }) : text({ en: "a month", de: "im Monat" })}</span>}
        {Boolean(amount) && converted && <span className="block text-sm text-foreground/80">{text({ en: `Billed as ${euro(amount!)}`, de: `Abgerechnet werden ${euro(amount!)}` })}</span>}
      </p>
      <p className="mt-1 min-h-12 text-base text-foreground/85">
        <T>{tier.description}</T>
      </p>
      <div className="mt-5">
        {id === "free" ? (
          <a href={DISCORD_BOT_INVITE_URL} target="_blank" rel="noopener noreferrer" className={action}>
            <T>{tier.cta}</T>
          </a>
        ) : isSelfServiceTier(id) && !paymentsEnabled ? (
          <>
            <PlanNoticeButton className="w-full" />
            <p data-payments-soon className="mt-2 text-center text-base text-foreground/80">
              {text(PAYMENTS_SOON_COPY)}
            </p>
          </>
        ) : isSelfServiceTier(id) && !compact ? (
          <button type="button" onClick={() => setOrder(id)} className={action}>
            <T>{owned >= 0 && index > owned ? `Upgrade to ${tier.name}` : tier.cta}</T>
          </button>
        ) : (
          <Link href={isSelfServiceTier(id) ? `/pricing#${id}` : "/enterprise"} className={action}>
            <T>{tier.cta}</T>
          </Link>
        )}
      </div>
      <ul className="mt-6 space-y-2.5 border-t border-border/70 pt-5 text-base">
        {(compact ? tier.features.filter((feature) => feature.included).slice(0, 4) : tier.features).map((feature) => (
          <li key={feature.name} className={cn("flex gap-2.5", feature.included ? "text-foreground" : "text-foreground/70")}>
            {feature.included ? <Check size={18} className="mt-0.5 shrink-0 text-primary" /> : <Minus size={18} className="mt-0.5 shrink-0" />}
            <span>
              {!feature.included && !("value" in feature && feature.value) && <span className="sr-only">{text({ en: "Not included: ", de: "Nicht enthalten: " })}</span>}
              <T>{feature.name}</T>
              {"value" in feature && feature.value && (
                <span className="block text-sm text-foreground/75">
                  <T>{feature.value}</T>
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
    </article>
  )
}
