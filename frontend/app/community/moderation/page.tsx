import Navigation from "@/components/navigation"
import { ModerationDesk } from "@/components/community/moderation-desk"
import { buildPageMetadata } from "@/lib/seo"
import { getText } from "@/lib/ui-language-server"

export async function generateMetadata() {
  const text = await getText()
  return buildPageMetadata({ title: text({ en: "Waiting for a check | VectoBeat", de: "Wartet auf Prüfung | VectoBeat" }), description: text({ en: "For helpers and the team.", de: "Für Helfer und das Team." }), path: "/community/moderation", noindex: true, language: text.language })
}

export default function ModerationPage() {
  return (
    <div className="min-h-screen">
      <Navigation />
      <main className="wrap max-w-4xl pb-24 pt-28 md:pt-36"><ModerationDesk /></main>
    </div>
  )
}
