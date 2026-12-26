import type { ReactNode } from "react"
import { buildPageMetadata } from "@/lib/seo"
import { getText } from "@/lib/ui-language-server"

export async function generateMetadata() {
  const text = await getText()
  return buildPageMetadata({
    title: text({ en: "Security updates | VectoBeat", de: "Sicherheitsupdates | VectoBeat" }),
    description: text({ en: "Which security updates VectoBeat has received, when they arrived and how to report a problem.", de: "Welche Sicherheitsupdates VectoBeat bekommen hat, wann sie kamen und wie du ein Problem meldest." }),
    path: "/security-patches",
    language: text.language,
  })
}

/** The page itself runs in the browser and cannot export metadata. */
export default function SecurityPatchesLayout({ children }: { children: ReactNode }) {
  return children
}
