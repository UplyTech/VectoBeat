import type { ReactNode } from "react"
import { privateMetadata } from "@/lib/private-metadata"

export const generateMetadata = privateMetadata({ en: "Second step", de: "Zweiter Schritt" })

/** The page itself runs in the browser and cannot export metadata. */
export default function TwoFactorLayout({ children }: { children: ReactNode }) {
  return children
}
