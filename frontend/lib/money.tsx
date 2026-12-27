"use client"

import { createContext, useCallback, useContext, useMemo, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import { COUNTRY_KEY } from "./country"
import { EURO, priceFormatter, type Money } from "./exchange-rates"
import { useLocale } from "./ui-language"

const MoneyContext = createContext<Money>(EURO)

/** The root layout looks up currency and rate on the server, so the first paint already shows the right price. */
export const MoneyProvider = ({ money, children }: { money: Money; children: ReactNode }) => <MoneyContext.Provider value={money}>{children}</MoneyContext.Provider>

/**
 * `price(6.99)` in the visitor's currency, `euro(6.99)` as it is charged.
 * `converted` says whether the two differ: then the euro price has to stand next to it.
 */
export function usePrice() {
  const money = useContext(MoneyContext)
  const locale = useLocale()
  return useMemo(() => ({ price: priceFormatter(locale, money), euro: priceFormatter(locale, EURO), converted: money.currency !== "EUR", date: money.date, currency: money.currency }), [locale, money])
}

/** Remembers the country in a cookie and repaints the page. */
export function useSetCountry() {
  const router = useRouter()
  return useCallback(
    (country: string) => {
      document.cookie = `${COUNTRY_KEY}=${country}; path=/; max-age=31536000; samesite=lax`
      router.refresh()
    },
    [router],
  )
}
