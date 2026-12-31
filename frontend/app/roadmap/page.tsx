import Link from "next/link"
import Footer from "@/components/footer"
import Navigation from "@/components/navigation"
import { ClosingCta } from "@/components/site/closing-cta"
import { PageHeader } from "@/components/site/page-header"
import { SmartLink } from "@/components/site/smart-link"
import { buildPageMetadata } from "@/lib/seo"
import { LINKS } from "@/lib/site-links"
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

type Item = { title: string; body: string; href?: string }

export default async function RoadmapPage() {
  const text = await getText()

  const now: Item[] = text({
    en: [
      { title: "More languages", body: "The most important texts are drafted in French, Spanish, Portuguese, Italian, Dutch, Polish and Turkish. People who speak them check and add the rest, and a language goes online at 80 percent.", href: "/translate" },
      { title: "Start of the paid plans", body: "Starter and Pro are built. They open once the business behind them is registered and every legal text has been checked.", href: "/pricing" },
      { title: "Connection to UplyTech", body: "Link your UplyTech account if you like. VectoBeat also works without it." },
    ],
    de: [
      { title: "Mehr Sprachen", body: "Die wichtigsten Texte liegen als Entwurf auf Französisch, Spanisch, Portugiesisch, Italienisch, Niederländisch, Polnisch und Türkisch bereit. Wer eine davon spricht, prüft sie und ergänzt den Rest. Ab 80 Prozent geht eine Sprache online.", href: "/translate" },
      { title: "Start der bezahlten Pläne", body: "Starter und Pro sind gebaut. Sie öffnen, sobald das Unternehmen dahinter angemeldet ist und jeder Rechtstext geprüft wurde.", href: "/pricing" },
      { title: "Verbindung mit UplyTech", body: "Verbinde dein UplyTech-Konto, wenn du magst. VectoBeat läuft auch ohne." },
    ],
  })
  const next: Item[] = text({
    en: [
      { title: "Your own invite link", body: "You see how many servers came through you, and yours gets Pro time in return.", href: "/refer" },
      { title: "Songs at the same volume", body: "Quiet and loud songs are evened out, so nobody reaches for the slider." },
      { title: "Whatever gets the most votes", body: "Ideas from you are on their own page. One vote per person.", href: "/ideas" },
    ],
    de: [
      { title: "Dein eigener Einladungslink", body: "Du siehst, wie viele Server über dich kamen, und deiner bekommt dafür Pro-Zeit.", href: "/refer" },
      { title: "Lieder gleich laut", body: "Leise und laute Lieder werden angeglichen, damit niemand zum Regler greifen muss." },
      { title: "Was die meisten Stimmen bekommt", body: "Eure Ideen stehen auf einer eigenen Seite. Jeder hat eine Stimme.", href: "/ideas" },
    ],
  })
  const live: Item[] = text({
    en: [
      { title: "Player in the browser", body: "Play, pause, sort and delete straight from the Control Panel." },
      { title: "A page for your members", body: "They request songs and vote on skipping, without access to the panel." },
      { title: "Commands in your language", body: "With Discord set to German, /play is called /spielen." },
      { title: "Music on a schedule", body: "Pick a playlist, a day and a time. The bot joins by itself." },
      { title: "Your year in pictures", body: "What your server listened to, for every month and the whole year." },
      { title: "Quiz and karaoke", body: "Guess songs together or sing along with the lyrics." },
      { title: "Records to collect", body: "Achievements for people and servers, with points and roles." },
      { title: "Rules that read like sentences", body: "Somebody joins, a playlist starts. You put it together yourself." },
      { title: "Your data, your say", body: "Statistics about you are off until you switch them on. Everything can be downloaded and deleted." },
    ],
    de: [
      { title: "Player im Browser", body: "Abspielen, pausieren, sortieren und löschen direkt im Control Panel." },
      { title: "Eine Seite für deine Mitglieder", body: "Sie wünschen sich Lieder und stimmen übers Überspringen ab, ohne Zugang zum Panel." },
      { title: "Befehle in deiner Sprache", body: "Steht dein Discord auf Deutsch, heißt /play einfach /spielen." },
      { title: "Musik nach Zeitplan", body: "Playlist, Tag und Uhrzeit wählen. Der Bot kommt von selbst." },
      { title: "Dein Jahr in Bildern", body: "Was dein Server gehört hat, für jeden Monat und das ganze Jahr." },
      { title: "Quiz und Karaoke", body: "Ratet zusammen Lieder oder singt mit dem Songtext mit." },
      { title: "Platten zum Sammeln", body: "Erfolge für Leute und Server, mit Punkten und Rollen." },
      { title: "Regeln wie Sätze", body: "Jemand kommt rein, eine Playlist startet. Du setzt es selbst zusammen." },
      { title: "Deine Daten, deine Entscheidung", body: "Statistik über dich ist aus, bis du sie einschaltest. Alles lässt sich herunterladen und löschen." },
    ],
  })

  const lanes = [
    { title: text({ en: "In the works", de: "In Arbeit" }), note: text({ en: "We are on it", de: "Wir sind dran" }), dot: "bg-primary", items: now },
    { title: text({ en: "Up next", de: "Als Nächstes" }), note: text({ en: "Planned, no date yet", de: "Geplant, noch ohne Termin" }), dot: "bg-[#a874ff]", items: next },
    { title: text({ en: "Already live", de: "Schon da" }), note: text({ en: "Works today", de: "Läuft schon" }), dot: "bg-white", items: live },
  ]

  return (
    <div className="overflow-x-clip">
      <Navigation />
      <main>
        <PageHeader
          scene="road" form="split"
          title={text({ en: "What comes next", de: "Was als Nächstes kommt" })}
          intro={text({ en: "Here is what we are working on. Missing something? Say so, most ideas come from server owners.", de: "Daran arbeiten wir. Fehlt dir etwas? Sag es uns, die meisten Ideen kommen von Serverbesitzern." })}
          actions={
            <>
              <Link href="/ideas" className="btn btn-flow">
                {text({ en: "Suggest something", de: "Idee vorschlagen" })}
              </Link>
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
            <ul className="space-y-4">
              {lane.items.map((item) => (
                <li key={item.title} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 bg-card p-5 sm:p-7">
                  <div className="min-w-0 flex-1 basis-72">
                    <h3 className="font-display text-2xl font-extrabold">{item.title}</h3>
                    <p className="mt-1 text-lg text-foreground/70">{item.body}</p>
                  </div>
                  {item.href && (
                    <Link href={item.href} aria-label={`${text({ en: "Have a look", de: "Ansehen" })}: ${item.title}`} className="font-medium text-primary underline underline-offset-4">
                      {text({ en: "Have a look", de: "Ansehen" })}
                    </Link>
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
