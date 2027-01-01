"use client"

/** What the order costs. */
import { T } from "@/components/site/t"
import { useText } from "@/lib/ui-language"
import type { Tier } from "./shared"
import { TERMS_NOTICE } from "./order-parts"

export const OrderSum = ({ plan, price, amount, yearly }: { plan: Tier; price: (amount: number) => string; amount: number; yearly: boolean }) => {
  const text = useText()

  return (
    <div data-order-summary className="rounded-lg border border-border bg-background p-4 text-base">
      <p className="font-semibold">
        VectoBeat {plan.name}, {price(amount)} {yearly ? text({ en: "a year", de: "im Jahr" }) : text({ en: "a month", de: "im Monat" })}
      </p>
      <ul className="mt-2 list-disc space-y-0.5 pl-5 text-foreground/75">
        {plan.value.map((entry) => (
          <li key={entry}>
            <T>{entry}</T>
          </li>
        ))}
      </ul>
      <p id="plan-term-notice" className="mt-3 text-foreground/75">
        {text(TERMS_NOTICE[yearly ? "yearly" : "monthly"])}
      </p>
    </div>
  )
}
