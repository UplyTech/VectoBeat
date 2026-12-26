import Image from "next/image"
import { buildPageMetadata } from "@/lib/seo"
import { DISCORD_SERVER_URL } from "@/lib/site-links"
import { getText } from "@/lib/ui-language-server"

export async function generateMetadata() {
  const text = await getText()
  return buildPageMetadata({
    title: text({ en: "Maintenance | VectoBeat", de: "Wartung | VectoBeat" }),
    description: text({ en: "VectoBeat is being updated.", de: "VectoBeat wird gerade aktualisiert." }),
    path: "/maintenance",
    noindex: true,
    language: text.language,
  })
}

/** Shown instead of every page while MAINTENANCE_MODE=1 is set (see proxy.ts). */
export default async function MaintenancePage() {
  const text = await getText()
  return (
    <main className="wrap flex min-h-dvh flex-col justify-center py-16">
      <div className="relative aspect-[4/5] overflow-hidden rounded-2xl border border-border sm:aspect-video">
        <Image src="/3d/room-off.webp" alt="" fill sizes="1152px" className="object-cover" priority />
        <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/90 via-black/60 to-transparent p-6 pt-32 sm:p-10 sm:pt-44">
          <h1 className="text-4xl font-extrabold text-white sm:text-6xl">{text({ en: "Short break. We are tidying up.", de: "Kurze Pause. Wir räumen auf." })}</h1>
          <p className="mt-4 max-w-[52ch] text-lg text-white/80">{text({ en: "The website and the Control Panel are being updated. Music on your server plays on meanwhile.", de: "Website und Control Panel werden gerade aktualisiert. Die Musik auf deinem Server läuft solange weiter." })}</p>
          <a href={DISCORD_SERVER_URL} target="_blank" rel="noopener noreferrer" className="btn btn-lg btn-flow mt-6">
            {text({ en: "News on Discord", de: "Neues auf Discord" })}
          </a>
        </div>
      </div>
    </main>
  )
}
