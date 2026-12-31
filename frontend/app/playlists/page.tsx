export const dynamic = "force-dynamic"

import Footer from "@/components/footer"
import Navigation from "@/components/navigation"
import { PlaylistGallery } from "@/components/community/playlist-gallery"
import { Band, Head, SceneTile } from "@/components/site/blocks"
import { PageHeader } from "@/components/site/page-header"
import { SmartLink } from "@/components/site/smart-link"
import { orEmpty } from "@/lib/community/core"
import { playlistGallery } from "@/lib/community/events"
import { ALL_MOODS } from "@/lib/moods"
import { buildPageMetadata } from "@/lib/seo"
import { LINKS } from "@/lib/site-links"
import { getText } from "@/lib/ui-language-server"

export async function generateMetadata() {
  const text = await getText()
  return buildPageMetadata({
    title: text({ en: "Playlists for your Discord server | VectoBeat", de: "Playlists für deinen Discord-Server | VectoBeat" }),
    description: text({ en: "Playlists that people from other servers recommend. Copy the command, paste it into Discord, and the whole list plays.", de: "Playlists, die Leute von anderen Servern empfehlen. Befehl kopieren, in Discord einfügen, und die ganze Liste läuft." }),
    path: "/playlists",
    language: text.language,
  })
}

export default async function PlaylistsPage() {
  const [text, playlists] = await Promise.all([getText(), orEmpty(playlistGallery(), [])])
  return (
    <div className="overflow-x-clip">
      <Navigation />
      <main>
        <PageHeader
          scene="tapes"
          form="poster"
          title={text({ en: "Borrow a tape.", de: "Leih dir eine Kassette." })}
          intro={text({ en: "Playlists that people from other servers recommend. You do not even have to rewind them.", de: "Playlists, die Leute von anderen Servern empfehlen. Zurückspulen musst du sie nicht mal." })}
          actions={<SmartLink link={LINKS.events} className="btn btn-lg btn-flow">{text({ en: "Suggest yours", de: "Deine vorschlagen" })}</SmartLink>}
        />
        <section className="wrap pb-20 md:pb-28">
          <Head title={text({ en: "On the shelf", de: "Im Regal" })} body={text({ en: "Everything that was suggested as playlist of the week and that we have checked. Copy the command and paste it into Discord.", de: "Alles, was als Playlist der Woche vorgeschlagen und von uns geprüft wurde. Kopier den Befehl und füg ihn in Discord ein." })} />
          {playlists.length > 0 ? <PlaylistGallery playlists={playlists} /> : <p className="mt-8 max-w-[50ch] text-xl">{text({ en: "The shelf is still empty. The first tape gets the best place, so go ahead.", de: "Das Regal ist noch leer. Die erste Kassette bekommt den besten Platz, also los." })}</p>}
        </section>
        <Band tone="violet" className="-mb-24">
          <Head title={text({ en: "No idea what fits?", de: "Keine Ahnung, was passt?" })} body={text({ en: "Then start with the mood. Our team has picked search words for each of them.", de: "Dann fang mit der Stimmung an. Zu jeder hat unser Team passende Suchwörter ausgesucht." })} />
          <ul className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {ALL_MOODS.slice(0, 6).map((mood) => <li key={mood.id}><SceneTile href={`/moods#${mood.id}`} scene={mood.scene} title={text(mood.name)} body={text(mood.line)} className="h-full" /></li>)}
          </ul>
        </Band>
      </main>
      <Footer />
    </div>
  )
}
