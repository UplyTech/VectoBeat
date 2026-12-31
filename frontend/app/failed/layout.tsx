import type { ReactNode } from "react"
import { privateMetadata } from "@/lib/private-metadata"

export const generateMetadata = privateMetadata({ en: "Payment not completed", de: "Zahlung nicht abgeschlossen" })

/** The page itself runs in the browser and cannot export metadata. */
export default function FailedLayout({ children }: { children: ReactNode }) {
  return children
}
