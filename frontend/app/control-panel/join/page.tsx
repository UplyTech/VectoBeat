import { JoinTeam } from "@/components/members/join-team"
import { buildPageMetadata } from "@/lib/seo"
import { getText } from "@/lib/ui-language-server"

export async function generateMetadata() {
  const text = await getText()
  return buildPageMetadata({ title: text({ en: "Join the team | VectoBeat", de: "Ins Team kommen | VectoBeat" }), description: text({ en: "Accept an invitation to the team of a Discord server.", de: "Nimm eine Einladung ins Team eines Discord-Servers an." }), path: "/control-panel/join", noindex: true, language: text.language })
}

export default async function JoinPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { guild } = await searchParams
  return <JoinTeam guildId={typeof guild === "string" && /^\d{1,20}$/.test(guild) ? guild : ""} />
}
