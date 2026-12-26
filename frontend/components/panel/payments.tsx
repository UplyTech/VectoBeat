"use client"

import { createContext, useContext, type ReactNode } from "react"

const PaymentsContext = createContext(false)

/** Hands the server switch PAYMENTS_ENABLED (lib/payments.ts) to the panel. Off unless the server says otherwise. */
export function PaymentsProvider({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  return <PaymentsContext.Provider value={enabled}>{children}</PaymentsContext.Provider>
}

export const usePaymentsEnabled = () => useContext(PaymentsContext)
