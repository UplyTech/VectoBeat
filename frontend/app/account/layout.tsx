import type { ReactNode } from "react"
import { privateMetadata } from "@/lib/private-metadata"

export const generateMetadata = privateMetadata({ en: "Account", de: "Konto" })

/** The page itself runs in the browser and cannot export metadata. */
export default function AccountLayout({ children }: { children: ReactNode }) {
  return children
}
