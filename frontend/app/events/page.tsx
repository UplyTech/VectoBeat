export const dynamic = "force-dynamic"

import { Words } from "@/components/site/words"
import Link from "next/link"
import { Emblem } from "@/components/community/emblem"
import { EventDesk } from "@/components/community/event-desk"
import { MonthForm } from "@/components/community/month-form"
import { PartyJoin } from "@/components/community/party-join"
import { PlaylistForm, PlaylistVotes } from "@/components/community/playlist-week"
import { WriteGate } from "@/components/community/write-gate"
import Footer from "@/components/footer"
import Navigation from "@/components/navigation"
import { PageHeader } from "@/components/site/page-header"
import { orEmpty } from "@/lib/community/core"
import { candidates, candidatesOf, lastWinner, monthOf, serversOfMonth, upcoming, weekOf, weeklyPlaylists } from "@/lib/community/events"
import { gateOf } from "@/lib/community/gate"
import { getViewer } from "@/lib/community/viewer"
import { getBotGuildPresence } from "@/lib/bot-status"
import { buildPageMetadata } from "@/lib/seo"
import { getText } from "@/lib/ui-language-server"

export async function generateMetadata() {
  const text = await getText()
  return buildPageMetadata({
    title: text({ en: "Evenings together | VectoBeat", de: "Gemeinsame Abende | VectoBeat" }),
    description: text({ en: "Playlist of the week, quiz evenings, listening parties on many servers at once and the server of the month.", de: "Playlist der Woche, Quizabende, Hörpartys auf vielen Servern gleichzeitig und der Server des Monats." }),
    path: "/events",
    language: text.language,
  })
}

export default async function EventsPage() {
  const now = new Date()
  const [text, viewer, withBot] = await Promise.all([getText(), getViewer(), getBotGuildPresence().catch(() => new Set<string>())])
  const guilds = (viewer?.user?.guilds ?? []).filter((guild) => guild.isAdmin && withBot.has(guild.id)).map(({ id, name }) => ({ id, name }))
  const ids = guilds.map((guild) => guild.id)
  const [events, playlists, winner, servers, own, waiting] = await Promise.all([
    orEmpty(upcoming(ids, now), []),
    orEmpty(weeklyPlaylists(viewer?.id ?? null, now), []),
    orEmpty(lastWinner(weekOf(new Date(now.getTime() - 7 * 86_400_000))), null),
    orEmpty(serversOfMonth(), []),
    ids.length ? orEmpty((async () => candidatesOf(ids))(), []) : [],
    viewer?.staff ? orEmpty((async () => candidates())(), []) : [],
  ])
  const when = new Intl.DateTimeFormat(text.locale, { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin", timeZoneName: "short" })
  const monthName = (month: string) => new Intl.DateTimeFormat(text.locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-01T00:00:00Z`))
  const [current, ...earlier] = servers[0]?.month === monthOf(now) ? servers : [null, ...servers]

  return (
    <div className="min-h-screen">
      <Navigation />
      <main>
        <PageHeader
          scene="crowd" form="split"
          title={text({ en: "Better together.", de: "Zusammen ist lauter." })}
          intro={text({ en: "A playlist everybody votes on, quiz evenings, and parties where many servers hear the same thing at the same second.", de: "Eine Playlist, über die alle abstimmen, Quizabende, und Partys, bei denen viele Server in derselben Sekunde dasselbe hören." })}
        />

        <section className="wrap pb-20">
          <h2 className="text-3xl font-extrabold sm:text-5xl"><Words>{text({ en: "Next evenings", de: "Die nächsten Abende" })}</Words></h2>
          {events.length === 0 && <p className="mt-4 max-w-[54ch] text-lg text-foreground/75">{text({ en: "Nothing is planned right now. New dates appear here and on our Discord server.", de: "Gerade ist nichts geplant. Neue Termine stehen hier und auf unserem Discord-Server." })}</p>}
          <ul className="mt-8 space-y-10">
            {events.map((event) => (
              <li key={event.id} className="grid items-start gap-x-10 gap-y-5 sm:grid-cols-[13rem_minmax(0,1fr)]">
                <Emblem shape="ticket" motif={event.kind === "party" ? "party" : "bulb"} metal="gold" className="w-52 -rotate-2" />
                <div>
                  <p className="text-lg text-primary"><time dateTime={event.startsAt}>{when.format(new Date(event.startsAt))}</time></p>
                  <h3 className="mt-1 break-words text-2xl font-extrabold sm:text-3xl">{event.title}</h3>
                  {event.body && <p className="mt-2 max-w-[64ch] whitespace-pre-line text-lg text-foreground/80">{event.body}</p>}
                  {event.kind === "party" && (
                    <>
                      <p className="mt-2 max-w-[64ch] text-foreground/75">
                        {text({ en: "The bot starts the playlist by itself, on every server that takes part and has people in a voice channel. What plays there before that ends.", de: "Der Bot startet die Playlist von selbst, auf jedem Server, der mitmacht und auf dem Leute im Sprachkanal sind. Was dort vorher lief, hört dann auf." })}{" "}
                        {event.url && <a href={event.url} target="_blank" rel="noreferrer nofollow" className="text-primary underline underline-offset-4">{text({ en: "See the playlist", de: "Playlist ansehen" })}</a>}
                      </p>
                      <PartyJoin eventId={event.id} guilds={guilds} joined={event.joined} servers={event.servers} signedIn={Boolean(viewer)} />
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="bg-[#251049] py-20 text-white">
          <div className="wrap grid items-start gap-x-16 gap-y-14 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
            <div>
              <h2 className="text-3xl font-extrabold sm:text-5xl"><Words>{text({ en: "Playlist of the week", de: "Playlist der Woche" })}</Words></h2>
              <p className="mt-3 max-w-[54ch] text-lg text-[#e4d8ff]">{text({ en: "Everybody suggests one and has one vote. It ends on Sunday at midnight.", de: "Jeder schlägt eine vor und hat eine Stimme. Schluss ist am Sonntag um Mitternacht." })}</p>
              {winner && (
                <p className="mt-6 text-lg">
                  {text({ en: "Won last week: ", de: "Letzte Woche gewonnen: " })}
                  <a href={winner.url} target="_blank" rel="noreferrer nofollow" className="font-semibold text-primary underline underline-offset-4">{winner.title}</a>
                  {winner.author && text({ en: ` from ${winner.author}`, de: ` von ${winner.author}` })}
                </p>
              )}
              {playlists.length > 0 ? <PlaylistVotes playlists={playlists} signedIn={Boolean(viewer)} /> : <p className="mt-6 text-lg">{text({ en: "Nobody has suggested one this week. Whoever starts has good chances.", de: "Diese Woche hat noch niemand eine vorgeschlagen. Wer anfängt, hat gute Chancen." })}</p>}
            </div>
            <div className="rounded-xl bg-black/25 p-6 sm:p-8">
              <WriteGate start={gateOf(viewer)} title={text({ en: "Suggest yours", de: "Deine vorschlagen" })} back="/events">
                <PlaylistForm />
              </WriteGate>
            </div>
          </div>
        </section>

        <section className="wrap grid items-start gap-x-16 gap-y-12 py-20 lg:grid-cols-2">
          <div>
            <h2 className="text-3xl font-extrabold sm:text-5xl"><Words>{text({ en: "Server of the month", de: "Server des Monats" })}</Words></h2>
            {current ? (
              <div className="mt-6">
                <p className="text-primary">{monthName(current.month!)}</p>
                <h3 className="mt-1 break-words text-3xl font-extrabold">{current.name}</h3>
                <p className="mt-3 text-lg text-foreground/80">{current.about}</p>
                {current.invite && <a href={current.invite} target="_blank" rel="noopener noreferrer nofollow" className="btn btn-line mt-5">{text({ en: "Visit the server", de: "Server besuchen" })}</a>}
              </div>
            ) : <p className="mt-4 max-w-[50ch] text-lg text-foreground/75">{text({ en: "None has been chosen for this month yet. Only servers that sign up themselves can win.", de: "Für diesen Monat steht noch keiner fest. Gewinnen können nur Server, die sich selbst melden." })}</p>}
            {earlier.length > 0 && <ul className="mt-8 space-y-1 text-foreground/75">{earlier.map((server) => server?.month && <li key={server.guildId}>{monthName(server.month)}: {server.name}</li>)}</ul>}
          </div>
          <div>
            <h3 className="text-2xl font-extrabold">{text({ en: "Sign up your server", de: "Deinen Server melden" })}</h3>
            {!viewer ? (
              <p className="mt-3 text-lg text-foreground/75"><Link href="/login?next=/events" className="text-primary underline underline-offset-4">{text({ en: "Sign in", de: "Melde dich an" })}</Link>{text({ en: ", then you can choose one of your servers.", de: ", dann kannst du einen deiner Server auswählen." })}</p>
            ) : guilds.length === 0 ? (
              <p className="mt-3 text-lg text-foreground/75">{text({ en: "For that you need a server that you run and that has VectoBeat.", de: "Dafür brauchst du einen Server, den du leitest und auf dem VectoBeat ist." })}</p>
            ) : <MonthForm guilds={guilds} own={own} />}
          </div>
        </section>
        {viewer?.staff && <section className="wrap pb-24"><EventDesk events={events} candidates={waiting} /></section>}
      </main>
      <Footer />
    </div>
  )
}
