import type { ReactNode } from "react"
import { privateMetadata } from "@/lib/private-metadata"

export const generateMetadata = privateMetadata({ en: "Thank you", de: "Danke" })

/** The page itself runs in the browser and cannot export metadata. */
export default function SuccessLayout({ children }: { children: ReactNode }) {
  return children
}
