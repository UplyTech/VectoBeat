import { OfflinePage } from "@/components/trouble/offline-page"
import { buildPageMetadata } from "@/lib/seo"
import { getText } from "@/lib/ui-language-server"

export async function generateMetadata() {
  const text = await getText()
  return buildPageMetadata({ title: text({ en: "No internet | VectoBeat", de: "Kein Internet | VectoBeat" }), description: text({ en: "This device is offline.", de: "Dieses Gerät ist offline." }), path: "/offline", noindex: true, language: text.language })
}

/** public/sw.js keeps this page on the device and shows it when nothing can be reached. */
export default function Page() {
  return <OfflinePage />
}
