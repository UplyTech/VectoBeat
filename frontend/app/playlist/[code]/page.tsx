import { notFound } from "next/navigation"
import { SharedPlaylist } from "@/components/panel/shared-playlist"
import { codeIn } from "@/components/panel/links"
import { buildPageMetadata } from "@/lib/seo"
import { getText } from "@/lib/ui-language-server"

export async function generateMetadata() {
  const text = await getText()
  return buildPageMetadata({
    title: text({ en: "A playlist for your server | VectoBeat", de: "Eine Playlist für deinen Server | VectoBeat" }),
    description: text({ en: "Somebody shares a playlist with you. Take it over to your Discord server.", de: "Jemand teilt eine Playlist mit dir. Übernimm sie auf deinen Discord-Server." }),
    path: "/playlist",
    noindex: true,
    language: text.language,
  })
}

export default async function Page({ params }: { params: Promise<{ code: string }> }) {
  const code = codeIn((await params).code)
  if (!code) notFound()
  return <SharedPlaylist code={code} />
}
