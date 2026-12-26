export const dynamic = "force-dynamic"

import { Shot } from "@/components/site/shot"
import Link from "next/link"
import { ArrowRight } from "lucide-react"
import Footer from "@/components/footer"
import Navigation from "@/components/navigation"
import { BotMessage } from "@/components/site/bot-message"
import { ClosingCta } from "@/components/site/closing-cta"
import { PageHeader } from "@/components/site/page-header"
import { Prop3D, type PropName } from "@/components/site/prop-3d"
import { QueueList } from "@/components/site/queue-list"
import { SmartLink } from "@/components/site/smart-link"
import { buildPageMetadata } from "@/lib/seo"
import { LINKS } from "@/lib/site-links"
import { getText } from "@/lib/ui-language-server"

export async function generateMetadata() {
  const text = await getText()
  return buildPageMetadata({
    title: text({ en: "Features | VectoBeat, the Discord music bot", de: "Funktionen | VectoBeat, der Musikbot für Discord" }),
    description: text({ en: "Queues, playlists, DJ roles, lyrics, music that keeps playing, a control panel in the browser, automation and an API. Everything VectoBeat does on your server.", de: "Warteschlangen, Playlists, DJ-Rollen, Songtexte, Musik, die weiterläuft, Control Panel im Browser und API: Das kann VectoBeat auf deinem Server." }),
    path: "/features",
    keywords: ["discord music bot features", "discord dj role", "discord playlist bot", "discord bot control panel", "discord music api"],
    language: text.language,
  })
}

export default async function FeaturesPage() {
  const text = await getText()

  const chapters: Array<{ id: string; object: PropName; title: string; intro: string; items: Array<[string, string]> }> = [
    {
      id: "sound",
      object: "headphones",
      title: text({ en: "Sound that stays clean", de: "Klang, der sauber bleibt" }),
      intro: text({ en: "Music in full quality, at one volume, without cracks when a source fails.", de: "Musik in voller Qualität, auf einer Lautstärke, ohne Knacken, wenn eine Quelle ausfällt." }),
      items: text({
        en: [
          ["Hi-fi presets", "Choose FLAC, AAC or Opus. The buffer adapts to the connection."],
          ["Even volume", "Quiet and loud songs are levelled, so nobody grabs the volume control."],
          ["Several sources", "YouTube, Spotify and SoundCloud. If one is stuck, the next one takes over."],
          ["Around the clock", "The bot stays in the channel and plays on, even when the queue runs dry."],
        ],
        de: [
          ["Hi-Fi-Voreinstellungen", "Wähle FLAC, AAC oder Opus. Der Puffer passt sich der Verbindung an."],
          ["Gleiche Lautstärke", "Leise und laute Songs werden angeglichen, niemand muss nachregeln."],
          ["Mehrere Quellen", "YouTube, Spotify und SoundCloud. Hängt eine, springt die nächste ein."],
          ["Rund um die Uhr", "Der Bot bleibt im Kanal und spielt weiter, auch wenn die Warteschlange leer ist."],
        ],
      }) as Array<[string, string]>,
    },
    {
      id: "control",
      object: "lock",
      title: text({ en: "Rules you set once", de: "Regeln, die du einmal festlegst" }),
      intro: text({ en: "You decide who may skip, how long songs are and when music plays.", de: "Du bestimmst, wer überspringt, wie lang Songs sind und wann Musik läuft." }),
      items: text({
        en: [
          ["DJ roles", "Give a role to the people who may stop, skip and sort. Every action is in the log."],
          ["Shared playlists", "Everyone adds songs, you set voting, veto and limits per person."],
          ["Automatic actions", "Commands start by role, by time or by webhook."],
          ["Suggestions", "The bot fills the queue with songs that fit what you have been listening to."],
        ],
        de: [
          ["DJ-Rollen", "Gib denen eine Rolle, die stoppen, überspringen und sortieren dürfen. Jede Aktion steht im Protokoll."],
          ["Gemeinsame Playlists", "Alle legen Songs hinein, du legst Abstimmung, Veto und Limits pro Person fest."],
          ["Automatische Aktionen", "Befehle starten nach Rolle, nach Uhrzeit oder per Webhook."],
          ["Vorschläge", "Der Bot füllt die Warteschlange mit Songs, die zu eurem Verlauf passen."],
        ],
      }) as Array<[string, string]>,
    },
    {
      id: "large",
      object: "server",
      title: text({ en: "Still calm on big evenings", de: "Auch an großen Abenden ruhig" }),
      intro: text({ en: "For servers with events, many channels and a team that wants to know what is going on.", de: "Für Server mit Events, vielen Kanälen und einem Team, das wissen will, was los ist." }),
      items: text({
        en: [
          ["Spread across machines", "Queues are mirrored in Redis. If one part restarts, the music goes on."],
          ["Alerts", "Set how long an answer may take and get a message when it takes longer."],
          ["Statistics", "See what was played, by whom, and when the most people were listening."],
          ["Audit log", "Every setting has a name and a time next to it."],
        ],
        de: [
          ["Auf mehrere Rechner verteilt", "Warteschlangen werden in Redis gespiegelt. Startet ein Teil neu, läuft die Musik weiter."],
          ["Meldungen", "Lege fest, wie lange eine Antwort dauern darf, und erhalte eine Nachricht, wenn es länger dauert."],
          ["Statistik", "Sieh, was lief, von wem es kam und wann die meisten zugehört haben."],
          ["Protokoll", "Neben jeder Änderung stehen Name und Uhrzeit."],
        ],
      }) as Array<[string, string]>,
    },
    {
      id: "build",
      object: "code",
      title: text({ en: "Connect your own tools", de: "Eigene Werkzeuge anschließen" }),
      intro: text({ en: "From Pro on you can reach the queue from your own code.", de: "Ab Pro erreichst du die Warteschlange aus deinem eigenen Code." }),
      items: text({
        en: [
          ["REST API", "Read queues, add songs, remove songs. With a key you can withdraw at any time."],
          ["Webhooks", "Get a signed message when a song starts, the queue changes or an action fires."],
          ["Plugins", "Add extensions from the plugin list in the Control Panel."],
        ],
        de: [
          ["REST-API", "Warteschlangen lesen, Songs hinzufügen und entfernen. Mit einem Schlüssel, den du jederzeit zurückziehst."],
          ["Webhooks", "Du bekommst eine signierte Nachricht, wenn ein Song startet, sich die Warteschlange ändert oder eine Aktion auslöst."],
          ["Plugins", "Erweiterungen aus der Plugin-Liste im Control Panel hinzufügen."],
        ],
      }) as Array<[string, string]>,
    },
  ]

  return (
    <div className="overflow-x-clip">
      <Navigation />
      <main>
        <PageHeader
          ground="orange"
          object="cassette"
          title={text({ en: "More than play and stop.", de: "Mehr als Play und Stopp." })}
          intro={text({ en: "From the first song to the server with ten thousand members. Here is everything VectoBeat takes off your hands.", de: "Vom ersten Song bis zum Server mit zehntausend Mitgliedern. Das alles nimmt VectoBeat dir ab." })}
          actions={
            <>
              <SmartLink link={LINKS.invite} className="btn btn-lg btn-flow" />
              <SmartLink link={LINKS.commands} className="btn btn-lg btn-line">
                {text({ en: "All commands", de: "Alle Befehle" })}
              </SmartLink>
            </>
          }
        />

        <section className="wrap grid items-start gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <figure className="enter overflow-hidden rounded-xl border border-border bg-card">
            <Shot name="panel-queue" alt={text({ en: "Queue in the Control Panel", de: "Warteschlange im Control Panel" })} className="w-full" />
            <figcaption className="border-t border-border px-5 py-4 text-foreground/75">{text({ en: "In the browser: sort with the mouse, search, clear.", de: "Im Browser: mit der Maus sortieren, suchen, leeren." })}</figcaption>
          </figure>
          <figure className="enter">
            <BotMessage command="/queue" title={text({ en: "Queue", de: "Warteschlange" })}>
              <QueueList />
            </BotMessage>
            <figcaption className="px-1 py-4 text-foreground/75">{text({ en: "In Discord: the same queue, one command away.", de: "In Discord: dieselbe Warteschlange, einen Befehl entfernt." })}</figcaption>
          </figure>
        </section>

        {chapters.map((chapter, i) => (
          <section key={chapter.id} id={chapter.id} className="wrap grid scroll-mt-24 gap-x-14 gap-y-8 pt-28 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            <div className="lg:sticky lg:top-28 lg:self-start">
              <Prop3D name={chapter.object} start={(i * 3) % 8} className="w-36 lg:w-56" />
              <h2 className="mt-3 max-w-[14ch] text-4xl font-extrabold sm:text-5xl">{chapter.title}</h2>
              <p className="mt-4 max-w-[44ch] text-lg text-foreground/70">{chapter.intro}</p>
            </div>
            <dl className="border-t border-border">
              {chapter.items.map(([title, body]) => (
                <div key={title} className="enter grid gap-x-8 gap-y-1.5 border-b border-border py-6 sm:grid-cols-[210px_minmax(0,1fr)]">
                  <dt className="text-xl font-semibold">{title}</dt>
                  <dd className="text-lg leading-relaxed text-foreground/70">{body}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}

        <section className="wrap pt-28">
          <h2 className="text-4xl font-extrabold sm:text-5xl">{text({ en: "Which plan has what?", de: "Was steckt in welchem Plan?" })}</h2>
          <p className="mt-4 max-w-[58ch] text-lg text-foreground/70">{text({ en: "Music, queue, DJ roles and the Control Panel are free. Longer queues, exports and the API come with Starter, Pro and Enterprise.", de: "Musik, Warteschlange, DJ-Rollen und Control Panel sind kostenlos. Längere Warteschlangen, Exporte und die API kommen mit Starter, Pro und Enterprise." })}</p>
          <Link href="/pricing#compare" className="btn btn-line mt-6">
            {text({ en: "Compare plans", de: "Pläne vergleichen" })} <ArrowRight size={18} />
          </Link>
        </section>

        <ClosingCta title={text({ en: "All of that with one invite.", de: "All das mit einer Einladung." })} object="headphones" second={LINKS.pricing} />
      </main>
      <Footer />
    </div>
  )
}
