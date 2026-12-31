import type { ReactNode } from "react"

export { generateMetadata } from "./metadata"

/** The page itself runs in the browser and cannot export metadata. */
export default function DeveloperLayout({ children }: { children: ReactNode }) {
  return children
}
