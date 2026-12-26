import { notFound } from "next/navigation"
import { MemberPage } from "@/components/members/member-page"
import { buildPageMetadata } from "@/lib/seo"
import { getText } from "@/lib/ui-language-server"

export async function generateMetadata() {
  const text = await getText()
  return buildPageMetadata({ title: text({ en: "What is playing | VectoBeat", de: "Was gerade läuft | VectoBeat" }), description: text({ en: "See what is playing on your Discord server, request a song and vote.", de: "Sieh, was auf deinem Discord-Server läuft, wünsch dir einen Song und stimm ab." }), path: "/s", noindex: true, language: text.language })
}

export default async function Page({ params }: { params: Promise<{ guildId: string }> }) {
  const { guildId } = await params
  if (!/^\d{1,20}$/.test(guildId)) notFound()
  return <MemberPage guildId={guildId} />
}
