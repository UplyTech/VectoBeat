import type { ReactNode } from "react"
import { PaymentsProvider } from "@/components/panel/payments"
import { paymentsEnabled } from "@/lib/payments"

// PAYMENTS_ENABLED is read when the page is requested, not during the build.
export const dynamic = "force-dynamic"

export default function ControlPanelLayout({ children }: { children: ReactNode }) {
  return <PaymentsProvider enabled={paymentsEnabled()}>{children}</PaymentsProvider>
}
