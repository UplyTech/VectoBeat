import Footer from "@/components/footer"
import Navigation from "@/components/navigation"
import { ClosingCta } from "@/components/site/closing-cta"
import { PageHeader } from "@/components/site/page-header"
import { SmartLink } from "@/components/site/smart-link"
import { buildPageMetadata } from "@/lib/seo"
import { LINKS, REPOSITORY_URL } from "@/lib/site-links"
import { getText } from "@/lib/ui-language-server"

export async function generateMetadata() {
  const text = await getText()
  return buildPageMetadata({
    title: text({ en: "Roadmap | VectoBeat, the Discord music bot", de: "Roadmap | VectoBeat, der Musikbot für Discord" }),
    description: text({ en: "What is being built for VectoBeat right now, what comes next and what is already live.", de: "Woran wir bei VectoBeat gerade arbeiten, was als Nächstes kommt und was schon fertig ist." }),
    path: "/roadmap",
    language: text.language,
  })
}

type Item = { title: string; body: string; issue?: number }

export default async function RoadmapPage() {
  const text = await getText()

  const now: Item[] = text({
    en: [
      { title: "One look for website, panel and bot", body: "The same colours, buttons and wording on every page and in every message.", issue: 49 },
      { title: "More languages", body: "Everything is prepared. What is missing are people who translate.", issue: 52 },
      { title: "Playback commands", body: "Fixes for /timeshift and /replay, and for servers with their own branding.", issue: 54 },
    ],
    de: [
      { title: "Ein Aussehen für Website, Panel und Bot", body: "Dieselben Farben, Knöpfe und Wörter auf jeder Seite und in jeder Nachricht.", issue: 49 },
      { title: "Mehr Sprachen", body: "Alles ist vorbereitet. Es fehlen nur Leute, die übersetzen.", issue: 52 },
      { title: "Befehle zur Wiedergabe", body: "Korrekturen für /timeshift und /replay und für Server mit eigenem Branding.", issue: 54 },
    ],
  })
  const next: Item[] = text({
    en: [
      { title: "Year in review", body: "Every December a picture story of what your server listened to." },
      { title: "Song requests by link", body: "Guests add one song without needing access to the panel." },
      { title: "Invite programme", body: "Pro days for everyone who brings a new server." },
    ],
    de: [
      { title: "Jahresrückblick", body: "Jeden Dezember eine Bildgeschichte darüber, was dein Server gehört hat." },
      { title: "Songwünsche per Link", body: "Gäste fügen einen Song hinzu, ohne Zugang zum Panel zu brauchen." },
      { title: "Einladungsprogramm", body: "Pro-Tage für alle, die einen neuen Server bringen." },
    ],
  })
  const live: Item[] = text({
    en: [
      { title: "Player in the browser", body: "Play, pause, sort and delete straight from the Control Panel." },
      { title: "Music on a schedule", body: "Pick a playlist, a day and a time. The bot joins by itself." },
      { title: "German and English", body: "Website, panel, mails and every message of the bot." },
      { title: "Even volume", body: "Loud and quiet songs are levelled." },
      { title: "Safety logs and exports", body: "Records for your team, with retention you set yourself." },
      { title: "Plugin list", body: "Extensions for automation, statistics and moderation." },
      { title: "Own name and logo", body: "White-label for Enterprise servers." },
      { title: "Several bots, one event", body: "Instances work together on very large evenings." },
      { title: "Early warnings", body: "The team hears about a weak region before listeners do." },
      { title: "Sign-in for organisations", body: "SSO and signed audit events for Enterprise." },
      { title: "Data export in one click", body: "Consents, rights and retention in one bundle." },
    ],
    de: [
      { title: "Player im Browser", body: "Abspielen, pausieren, sortieren und löschen direkt im Control Panel." },
      { title: "Musik nach Zeitplan", body: "Playlist, Tag und Uhrzeit wählen. Der Bot kommt von selbst." },
      { title: "Deutsch und Englisch", body: "Website, Panel, Mails und jede Nachricht des Bots." },
      { title: "Gleiche Lautstärke", body: "Laute und leise Songs werden angeglichen." },
      { title: "Sicherheitsprotokolle und Exporte", body: "Nachweise für dein Team, mit einer Aufbewahrung, die du festlegst." },
      { title: "Plugin-Liste", body: "Erweiterungen für Automatik, Statistik und Moderation." },
      { title: "Eigener Name und eigenes Logo", body: "White-Label für Enterprise-Server." },
      { title: "Mehrere Bots, ein Event", body: "Instanzen arbeiten an sehr großen Abenden zusammen." },
      { title: "Frühe Warnungen", body: "Das Team erfährt von einer schwachen Region, bevor es jemand hört." },
      { title: "Anmeldung für Organisationen", body: "SSO und signierte Protokolle für Enterprise." },
      { title: "Datenexport mit einem Klick", body: "Einwilligungen, Rechte und Aufbewahrung in einem Paket." },
    ],
  })

  const lanes = [
    { title: text({ en: "In the works", de: "In Arbeit" }), note: text({ en: "Open on GitHub", de: "Offen auf GitHub" }), dot: "bg-primary", items: now },
    { title: text({ en: "Up next", de: "Als Nächstes" }), note: text({ en: "Planned, no date yet", de: "Geplant, noch ohne Termin" }), dot: "bg-[#a874ff]", items: next },
    { title: text({ en: "Already live", de: "Schon da" }), note: text({ en: "Since January 2026", de: "Seit Januar 2026" }), dot: "bg-emerald-400", items: live },
  ]

  return (
    <div className="overflow-x-clip">
      <Navigation />
      <main>
        <PageHeader
          form="article"
          title={text({ en: "What comes next", de: "Was als Nächstes kommt" })}
          intro={text({ en: "Here is what we are working on. Missing something? Say so, most ideas come from server owners.", de: "Daran arbeiten wir. Fehlt dir etwas? Sag es uns, die meisten Ideen kommen von Serverbesitzern." })}
          actions={
            <>
              <a href={`${REPOSITORY_URL}/issues`} target="_blank" rel="noopener noreferrer" className="btn btn-flow">
                {text({ en: "Suggest something", de: "Idee vorschlagen" })}
              </a>
              <SmartLink link={LINKS.changelog} className="btn btn-line" />
            </>
          }
        />
        {lanes.map((lane) => (
          <section key={lane.title} className="wrap grid gap-x-14 gap-y-6 pb-20 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
            <div className="lg:sticky lg:top-28 lg:self-start">
              <h2 className="text-3xl font-extrabold sm:text-4xl">{lane.title}</h2>
              <p className="mt-2 flex items-center gap-2.5 text-foreground/65">
                <span className={`size-2.5 rounded-full ${lane.dot}`} /> {lane.note}
              </p>
            </div>
            <ul className="border-t border-border">
              {lane.items.map((item) => (
                <li key={item.title} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-border py-5">
                  <div className="min-w-0 flex-1 basis-72">
                    <h3 className="text-xl font-semibold">{item.title}</h3>
                    <p className="mt-1 text-lg text-foreground/70">{item.body}</p>
                  </div>
                  {item.issue && (
                    <a href={`${REPOSITORY_URL}/issues/${item.issue}`} target="_blank" rel="noopener noreferrer" className="font-medium text-primary underline underline-offset-4">
                      #{item.issue}
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ))}
        <ClosingCta title={text({ en: "What is there already is worth it.", de: "Was schon da ist, lohnt sich." })} object="cassette" second={LINKS.discord} />
      </main>
      <Footer />
    </div>
  )
}
