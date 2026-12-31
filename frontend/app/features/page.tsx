export const dynamic = "force-dynamic"

import { FunctionFinder } from "@/components/site/function-finder"
import { Shot } from "@/components/site/shot"
import Link from "next/link"
import Footer from "@/components/footer"
import Navigation from "@/components/navigation"
import { BotMessage } from "@/components/site/bot-message"
import { Band, Head, Photo, SceneTile, type Tone } from "@/components/site/blocks"
import { ClosingCta } from "@/components/site/closing-cta"
import { Assemble } from "@/components/site/assemble"
import { PageHeader } from "@/components/site/page-header"
import { QueueList } from "@/components/site/queue-list"
import { SmartLink } from "@/components/site/smart-link"
import { FUNCTIONS, FUNCTION_GROUPS } from "@/lib/functions"
import { MEMBERSHIP_TIERS } from "@/lib/memberships"
import { buildPageMetadata } from "@/lib/seo"
import { LINKS } from "@/lib/site-links"
import { getText } from "@/lib/ui-language-server"
import { cn } from "@/lib/utils"

/** Colour behind each chapter, null is the plain ground of the page. */
const GROUND: Array<Tone | null> = ["violet", null, "violet", null, "violet"]

export async function generateMetadata() {
  const text = await getText()
  return buildPageMetadata({
    title: text({ en: "Music bot with a control panel | VectoBeat for Discord", de: "Musikbot mit Control Panel | VectoBeat für Discord" }),
    description: text({ en: "Queues, playlists, DJ roles, lyrics, music that keeps playing, a control panel in the browser, automation and an API. Everything VectoBeat does on your server.", de: "Warteschlangen, Playlists, DJ-Rollen, Liedtexte, Musik, die weiterläuft, Control Panel im Browser und API: Das kann VectoBeat auf deinem Server." }),
    path: "/features",
    keywords: ["discord music bot features", "discord dj role", "discord playlist bot", "discord bot control panel", "discord music api"],
    language: text.language,
  })
}

export default async function FeaturesPage() {
  const text = await getText()

  return (
    <div className="overflow-x-clip">
      <Navigation />
      <main>
        <PageHeader
          scene="mixer" form="split"
          title={text({ en: "More than play and stop.", de: "Mehr als Play und Stopp." })}
          intro={text({ en: "From the first song to the server with ten thousand members. Here is everything VectoBeat takes off your hands.", de: "Vom ersten Lied bis zum Server mit zehntausend Mitgliedern. Das alles nimmt VectoBeat dir ab." })}
          actions={
            <>
              <SmartLink link={LINKS.invite} className="btn btn-lg btn-flow" />
              <SmartLink link={LINKS.commands} className="btn btn-lg btn-line">
                {text({ en: "All commands", de: "Alle Befehle" })}
              </SmartLink>
            </>
          }
        />

        <section className="wrap grid items-start gap-5 pb-20 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <figure data-still>
            <Assemble><Shot name="panel-queue" alt={text({ en: "Queue in the Control Panel", de: "Warteschlange im Control Panel" })} className="w-full" /></Assemble>
            <figcaption className="px-1 py-4 text-foreground/75">{text({ en: "In the browser: sort with the mouse, search, clear.", de: "Im Browser: mit der Maus sortieren, suchen, leeren." })}</figcaption>
          </figure>
          <figure className="enter">
            <BotMessage command="/queue" title={text({ en: "Queue", de: "Warteschlange" })}>
              <QueueList />
            </BotMessage>
            <figcaption className="px-1 py-4 text-foreground/75">{text({ en: "In Discord: the same queue, one command away.", de: "In Discord: dieselbe Warteschlange, einen Befehl entfernt." })}</figcaption>
          </figure>
        </section>

        <FunctionFinder
          chapters={FUNCTION_GROUPS.map((group) => ({ id: group.id, title: text(group.title) }))}
          entries={FUNCTIONS.map((one) => ({ slug: one.slug, name: text(one.name), tile: text(one.tile), words: [one.name.en, one.name.de, text(one.tile), ...one.steps.map((step) => text(step.title))].join(" ") }))}
        />

        {FUNCTION_GROUPS.map((group, i) => {
          const pages = FUNCTIONS.filter((one) => one.group === group.id)
          const [first, ...rest] = pages
          const tone = GROUND[i % GROUND.length]
          const inside = (
            <>
              <Head title={text(group.title)} />
              <ul className="mt-8 grid gap-3 sm:mt-10 sm:gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {[first, ...rest].map((one, at) => {
                  // One picture is always the big one. It changes sides from chapter to chapter and fills up what the row has left.
                  const big = at === 0
                  return (
                    <li key={one.slug} className={cn(big && "sm:col-span-2 lg:row-span-2", big && i % 2 === 1 && "lg:order-last lg:col-start-3 lg:row-start-1", !big && rest.length % 2 === 1 && at === rest.length && "sm:col-span-2 lg:col-span-1", rest.length % 4 === 3 && at === rest.length && "lg:col-span-2")}>
                      <SceneTile href={`/features/${one.slug}`} scene={one.scene} title={text(one.name)} body={text(one.tile)} note={one.plan === "free" ? undefined : text({ en: `From ${MEMBERSHIP_TIERS[one.plan].name} on`, de: `Ab ${MEMBERSHIP_TIERS[one.plan].name}` })} big={big} className="h-full" />
                    </li>
                  )
                })}
              </ul>
            </>
          )
          return tone ? <Band key={group.id} id={group.id} tone={tone}>{inside}</Band> : <section key={group.id} id={group.id} className="wrap scroll-mt-16 py-20 md:py-28">{inside}</section>
        })}

        <section className="wrap grid items-center gap-x-16 gap-y-10 py-20 md:py-28 lg:grid-cols-2">
          <div>
            <Head
              title={text({ en: "Which plan has what?", de: "Was steckt in welchem Plan?" })}
              body={text({ en: "Music, queue, DJ roles and the Control Panel are free. Longer queues, exports and the API come with Starter, Pro and Enterprise.", de: "Musik, Warteschlange, DJ-Rollen und Control Panel sind kostenlos. Längere Warteschlangen, Exporte und die API kommen mit Starter, Pro und Enterprise." })}
            />
            <Link href="/pricing#compare" className="btn btn-lg btn-line mt-7">{text({ en: "Compare plans", de: "Pläne vergleichen" })}</Link>
          </div>
          <Photo scene="coins" tilt={1.4} />
        </section>

        <ClosingCta title={text({ en: "All of that with one invite.", de: "All das mit einer Einladung." })} object="headphones" flush second={LINKS.pricing} />
      </main>
      <Footer />
    </div>
  )
}
