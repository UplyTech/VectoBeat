import { Words } from "@/components/site/words"
import Image from "next/image"
import { Download } from "lucide-react"
import Footer from "@/components/footer"
import Navigation from "@/components/navigation"
import { Band, Head } from "@/components/site/blocks"
import { PageHeader } from "@/components/site/page-header"
import { SUPPORT_EMAIL } from "@/lib/legal/company"
import { buildPageMetadata } from "@/lib/seo"
import { getText } from "@/lib/ui-language-server"

export async function generateMetadata() {
  const text = await getText()
  return buildPageMetadata({
    title: text({ en: "Press and logos | VectoBeat", de: "Presse und Logos | VectoBeat" }),
    description: text({ en: "Logo, pictures, colours and short texts about VectoBeat for articles, videos and bot lists.", de: "Logo, Bilder, Farben und kurze Texte über VectoBeat für Artikel, Videos und Botlisten." }),
    path: "/press",
    language: text.language,
  })
}

const FILES = [
  { file: "/logo.png", name: { en: "Logo", de: "Logo" }, contain: true },
  { file: "/3d/record-04.webp", name: { en: "Record", de: "Schallplatte" }, contain: true },
  { file: "/3d/party.webp", name: { en: "Evening with music", de: "Abend mit Musik" }, contain: false },
  { file: "/shots/panel-player.webp", name: { en: "Control Panel", de: "Control Panel" }, contain: false },
]
const COLOURS = [
  { hex: "#FF8A1E", name: { en: "Orange", de: "Orange" }, dark: true },
  { hex: "#A874FF", name: { en: "Violet", de: "Violett" }, dark: true },
  { hex: "#3B1D72", name: { en: "Deep violet", de: "Tiefviolett" }, dark: false },
  { hex: "#0A0A0C", name: { en: "Black", de: "Schwarz" }, dark: false },
]

export default async function PressPage() {
  const text = await getText()
  const blurbs = text({
    en: [
      ["In one sentence", "VectoBeat is a free music bot for Discord with a control panel in the browser."],
      ["In three sentences", "VectoBeat plays music in Discord voice channels. Invite it, join a channel, type /play. Queues, DJ roles and the control panel are free; playlists, automatic actions and an API come with the paid plans."],
    ],
    de: [
      ["In einem Satz", "VectoBeat ist ein kostenloser Musikbot für Discord mit Control Panel im Browser."],
      ["In drei Sätzen", "VectoBeat spielt Musik in Discord-Sprachkanälen. Einladen, Kanal betreten, /play tippen. Warteschlange, DJ-Rollen und Control Panel sind kostenlos, Playlists, automatische Aktionen und eine API gibt es in den bezahlten Plänen."],
    ],
  })
  return (
    <div className="overflow-x-clip">
      <Navigation />
      <main>
        <PageHeader
          scene="camera" form="split"
          title={text({ en: "For your article, video or list", de: "Für deinen Artikel, dein Video, deine Liste" })}
          intro={text({ en: "Use these pictures and texts freely when you write about VectoBeat. Please leave the logo as it is.", de: "Diese Bilder und Texte darfst du frei verwenden, wenn es um VectoBeat geht. Lass das Logo bitte, wie es ist." })}
        />
        <section className="wrap grid gap-5 sm:grid-cols-2">
          {FILES.map((entry) => (
            <figure key={entry.file} className="overflow-hidden bg-card">
              <div className="relative aspect-video">
                <Image src={entry.file} alt={text(entry.name)} fill sizes="560px" className={entry.contain ? "object-contain p-6" : "object-cover object-top"} />
              </div>
              <figcaption className="flex items-center justify-between gap-4 border-t border-border px-5 py-3">
                <span className="text-lg font-semibold">{text(entry.name)}</span>
                <a href={entry.file} download className="btn btn-sm btn-line">
                  <Download size={16} /> {text({ en: "Download", de: "Herunterladen" })}
                </a>
              </figcaption>
            </figure>
          ))}
        </section>
        <section className="wrap pt-24">
          <h2 className="text-4xl font-extrabold"><Words>{text({ en: "Colours", de: "Farben" })}</Words></h2>
          <ul className="mt-6 grid grid-cols-2 overflow-hidden rounded-xl border border-border lg:grid-cols-4">
            {COLOURS.map((colour) => (
              <li key={colour.hex} className="flex h-40 flex-col justify-end p-5" style={{ background: colour.hex, color: colour.dark ? "#14090a" : "#fff" }}>
                <span className="text-lg font-semibold">{text(colour.name)}</span>
                <span className="font-mono">{colour.hex}</span>
              </li>
            ))}
          </ul>
        </section>
        <Band tone="violet" className="mt-24 -mb-24">
          <Head title={text({ en: "Texts to copy", de: "Texte zum Übernehmen" })} />
          <dl className="mt-8 space-y-8">
            {blurbs.map(([title, body]) => (
              <div key={title} className="grid gap-x-10 gap-y-1 md:grid-cols-[220px_minmax(0,1fr)]">
                <dt className="font-display text-2xl font-extrabold">{title}</dt>
                <dd className="max-w-[62ch] text-xl">{body}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-8 text-lg text-foreground/70">
            {text({ en: "Questions, interviews, other formats: ", de: "Fragen, Interviews, andere Formate: " })}
            <a href={`mailto:${SUPPORT_EMAIL}`} className="font-medium text-primary underline underline-offset-4">
              {SUPPORT_EMAIL}
            </a>
          </p>
        </Band>
      </main>
      <Footer />
    </div>
  )
}
