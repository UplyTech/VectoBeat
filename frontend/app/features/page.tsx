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
      title: text({ en: "The sound you want", de: "Klang, wie du ihn magst" }),
      intro: text({ en: "Where the songs come from, how they sound and what happens in between.", de: "Woher die Songs kommen, wie sie klingen und was dazwischen passiert." }),
      items: text({
        en: [
          ["Full sound", "From Pro on, songs keep all their treble. In Free and Starter the sound is a little softer."],
          ["Fades", "From Pro on, a song gets quieter at the end and the next one gets louder."],
          ["Several sources", "YouTube, Spotify, SoundCloud and Deezer. If one search finds nothing, the bot asks the next source."],
          ["Around the clock", "The bot stays in the channel. From Pro on it continues with songs that fit when the queue is empty."],
        ],
        de: [
          ["Voller Klang", "Ab Pro behalten Songs alle Höhen. In Free und Starter klingen sie etwas weicher."],
          ["Sanfte Übergänge", "Ab Pro wird ein Song am Ende leiser und der nächste lauter."],
          ["Mehrere Quellen", "YouTube, Spotify, SoundCloud und Deezer. Findet eine Suche nichts, fragt der Bot die nächste Quelle."],
          ["Rund um die Uhr", "Der Bot bleibt im Kanal. Ab Pro macht er mit passenden Songs weiter, wenn die Warteschlange leer ist."],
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
          ["Who may do what", "Adding, skipping and sorting: for everyone, by vote, or only for DJs. You choose each one."],
          ["Limits", "Set how long a song may be and how many songs one person may have waiting."],
          ["Music on a schedule", "From Pro on, a playlist starts by itself on the days and at the time you choose."],
          ["A page for members", "People from your server see what is playing, request songs and vote in the browser, if you want that."],
          ["Suggestions", "From Pro on, the bot continues with songs that fit when the queue is empty."],
        ],
        de: [
          ["DJ-Rollen", "Gib denen eine Rolle, die stoppen, überspringen und sortieren dürfen. Jede Aktion steht im Protokoll."],
          ["Wer darf was", "Hinzufügen, überspringen und sortieren: für alle, per Abstimmung oder nur für DJs. Du wählst jedes einzeln."],
          ["Grenzen", "Leg fest, wie lang ein Song sein darf und wie viele Songs eine Person warten lassen darf."],
          ["Musik nach Zeitplan", "Ab Pro startet eine Playlist von selbst, an den Tagen und zu der Uhrzeit, die du wählst."],
          ["Eine Seite für Mitglieder", "Leute von deinem Server sehen im Browser, was läuft, wünschen sich Songs und stimmen ab, wenn du das möchtest."],
          ["Vorschläge", "Ab Pro macht der Bot mit passenden Songs weiter, wenn die Warteschlange leer ist."],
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
          ["Several music servers", "If one of them fails, another one takes over."],
          ["A team in the browser", "Moderators use player and playlists without getting rights on Discord."],
          ["Statistics", "See what was played, by whom, and when the most people were listening."],
          ["Log", "From Pro on, every changed setting has a name and a time next to it."],
        ],
        de: [
          ["Mehrere Musikserver", "Fällt einer aus, übernimmt ein anderer."],
          ["Ein Team im Browser", "Mods benutzen Player und Playlists, ohne Rechte auf Discord zu bekommen."],
          ["Statistik", "Sieh, was lief, von wem es kam und wann die meisten zugehört haben."],
          ["Protokoll", "Ab Pro stehen neben jeder geänderten Einstellung Name und Uhrzeit."],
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
          ["Events", "Your program gets a signed message when a song starts, is skipped, or the queue is empty."],
          ["Plugins", "Add extensions from the plugin list in the Control Panel."],
        ],
        de: [
          ["REST-API", "Warteschlangen lesen, Songs hinzufügen und entfernen. Mit einem Schlüssel, den du jederzeit zurückziehst."],
          ["Ereignisse", "Dein Programm bekommt eine signierte Nachricht, wenn ein Song startet, übersprungen wird oder die Warteschlange leer ist."],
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
