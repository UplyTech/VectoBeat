import { Welcome } from "@/components/welcome/welcome"
import { buildPageMetadata } from "@/lib/seo"
import { getText } from "@/lib/ui-language-server"

export async function generateMetadata() {
  const text = await getText()
  return buildPageMetadata({
    title: text({ en: "Set up your server | VectoBeat", de: "Server einrichten | VectoBeat" }),
    description: text({ en: "Five short questions, then type /play.", de: "Fünf kurze Fragen, dann /play tippen." }),
    path: "/welcome",
    noindex: true,
    language: text.language,
  })
}

/** People land here after adding the bot. Discord calls the server `guild_id`, our own links call it `guild`. */
export default async function WelcomePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams
  const guild = [params.guild, params.guild_id].find((value): value is string => typeof value === "string" && /^\d{1,20}$/.test(value))
  return <Welcome guild={guild ?? null} />
}
