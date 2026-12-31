export const dynamic = "force-dynamic"

import { Shot } from "@/components/site/shot"
import Link from "next/link"
import { ArrowRight } from "lucide-react"
import DiscordWidget from "@/components/discord-widget"
import Footer from "@/components/footer"
import Navigation from "@/components/navigation"
import { Plans } from "@/components/plans"
import { paymentsEnabled } from "@/lib/payments"
import { Apart } from "@/components/site/apart"
import { Assemble } from "@/components/site/assemble"
import { BotMessage } from "@/components/site/bot-message"
import { DiscordInvite } from "@/components/site/discord-invite"
import { FilmButton } from "@/components/site/film-button"
import { Finale } from "@/components/site/finale"
import { Rights } from "@/components/site/rights"
import { ScrollColour } from "@/components/site/scroll-colour"
import { Turning } from "@/components/site/turning"
import { DiscordDemo } from "@/components/site/discord-demo"
import { LiveNumbers } from "@/components/site/live-numbers"
import { Prop3D, type PropName } from "@/components/site/prop-3d"
import { RecordDeck } from "@/components/site/record-deck"
import { QueueList } from "@/components/site/queue-list"
import { ReviewWall } from "@/components/site/review-wall"
import { Room } from "@/components/site/room"
import { SmartLink } from "@/components/site/smart-link"
import { Words } from "@/components/site/words"
import { getBotCommands } from "@/lib/commands"
import { BOT_PERMISSIONS } from "@/lib/bot-permissions"
import { filmLanguages } from "@/lib/film"
import { discordInviteWords } from "@/lib/invite-words"
import { getSiteNumbers } from "@/lib/site-numbers"
import { jsonLd } from "@/lib/json-ld"
import { buildPageMetadata, siteUrl } from "@/lib/seo"
import { DISCORD_SERVER_URL, LINKS, REPOSITORY_URL } from "@/lib/site-links"
import { getText } from "@/lib/ui-language-server"

export async function generateMetadata() {
  const text = await getText()
  return buildPageMetadata({
    title: text({ en: "VectoBeat | Free music bot for your Discord server", de: "VectoBeat | Kostenloser Musikbot für deinen Discord-Server" }),
    description: text({ en: "Invite the bot, join a voice channel, type /play. Music, queues, playlists and a control panel in the browser for your Discord server.", de: "Bot einladen, Sprachkanal betreten, /play tippen. Musik, Warteschlangen, Playlists und ein Control Panel im Browser für deinen Discord-Server." }),
    path: "/",
    keywords: ["discord music bot", "free discord music bot", "discord bot", "musikbot discord", "discord playlist bot", "vectobeat"],
    language: text.language,
  })
}

const structuredData = [
  { "@context": "https://schema.org", "@type": "Organization", name: "VectoBeat", url: siteUrl, logo: `${siteUrl}/logo.png`, sameAs: [REPOSITORY_URL, DISCORD_SERVER_URL] },
  { "@context": "https://schema.org", "@type": "WebSite", url: siteUrl, name: "VectoBeat" },
  {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "VectoBeat",
    operatingSystem: "Discord",
    applicationCategory: "MultimediaApplication",
    offers: { "@type": "Offer", price: "0", priceCurrency: "EUR", url: `${siteUrl}/pricing` },
  },
]

export default async function Home() {
  const [text, metrics, commands] = await Promise.all([getText(), getSiteNumbers().then((numbers) => numbers?.home ?? null), getBotCommands().catch(() => [])])
  const commandCount = commands.length

  const steps: Array<{ object: PropName; title: string; body: string }> = [
    {
      object: "badge",
      title: text({ en: "Invite the bot", de: "Bot einladen" }),
      body: text({ en: "Press “Get it on my server”, pick your server, confirm the rights. No account, no card.", de: "Auf „Auf meinen Server holen“ drücken, Server wählen, Rechte bestätigen. Ohne Konto, ohne Karte." }),
    },
    {
      object: "headphones",
      title: text({ en: "Join a voice channel", de: "Sprachkanal betreten" }),
      body: text({ en: "Any channel will do. The bot comes to wherever you are sitting.", de: "Irgendeinen. Der Bot kommt dorthin, wo du gerade sitzt." }),
    },
    {
      object: "record",
      title: text({ en: "Type /play", de: "/play tippen" }),
      body: text({ en: "Add a title or a link and press Enter. The music starts for everyone in the channel.", de: "Titel oder Link dahinter, Enter. Die Musik läuft für alle im Kanal." }),
    },
  ]

  const everyday = text({
    en: ["Shuffle", "Lyrics", "Loop", "Saved playlists", "DJ roles", "Plays on without you", "Volume", "Jump to a minute", "Queue up to 100 songs for free", "Autoplay"],
    de: ["Zufallswiedergabe", "Liedtexte", "Schleife", "Eigene Playlists", "DJ-Rollen", "Läuft ohne dich weiter", "Lautstärke", "Zu einer Minute springen", "Bis zu 100 Lieder gratis in der Warteschlange", "Autoplay"],
  })

  const places = [
    { ...LINKS.gaming, object: "gamepad" as const, line: text({ en: "One queue for the lobby, the match and the hour after it.", de: "Eine Warteschlange für die Lobby, das Match und die Stunde danach." }) },
    { ...LINKS.study, object: "lamp" as const, line: text({ en: "Soft music that keeps going while nobody touches it.", de: "Leise Musik, die weiterläuft, ohne dass jemand sie anfasst." }) },
    { ...LINKS.creators, object: "cassette" as const, line: text({ en: "Your viewers add songs, your moderators keep control.", de: "Deine Zuschauer wünschen sich Lieder, deine Mods behalten die Kontrolle." }) },
  ]

  return (
    <div className="relative overflow-x-clip">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(structuredData)} />
      <ScrollColour />
      <Navigation />
      <main>
        <Turning className="absolute -z-[5] w-[620px] max-w-none opacity-45 -right-[330px] -top-10 lg:left-[52%] lg:right-auto lg:top-16 lg:w-[1080px] lg:opacity-80" />
        <section className="wrap relative grid items-center gap-10 pb-16 pt-24 md:pt-28 lg:min-h-[min(900px,100dvh)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] lg:gap-12">
          <div>
            <h1 className="text-[2.75rem] font-extrabold leading-[0.98] sm:text-6xl xl:text-[4.6rem]">
              {text({ en: "Your server deserves better than silence.", de: "Dein Server hat was Besseres verdient als Stille." })}
            </h1>
            <p className="mt-6 max-w-[46ch] text-lg leading-relaxed text-foreground/75 sm:text-xl">
              {text({
                en: "VectoBeat plays music in your Discord voice channel. Free, set up in three steps, and everyone hears the same song at the same time.",
                de: "VectoBeat spielt Musik in deinem Discord-Sprachkanal. Kostenlos, in drei Schritten startklar, und alle hören dasselbe Lied zur selben Zeit.",
              })}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <SmartLink link={LINKS.invite} className="btn btn-lg btn-flow" />
              <SmartLink link={LINKS.guide} className="btn btn-lg btn-line">
                {text({ en: "See how it works", de: "So geht's" })}
              </SmartLink>
              <FilmButton languages={filmLanguages()} length="2:40" />
            </div>
            <Rights className="mt-5" />
          </div>
          <div id="try">
            <p className="mb-3 font-semibold text-foreground/80">{text({ en: "Try it right here. Turn your sound on.", de: "Probier es gleich hier aus. Mach den Ton an." })}</p>
            <DiscordDemo />
          </div>
        </section>

        <Room />

        <RecordDeck />

        <section className="wrap pt-28">
          <h2 className="max-w-[16ch] text-4xl font-extrabold sm:text-6xl"><Words>{text({ en: "Three steps, then it plays.", de: "Drei Schritte, dann läuft's." })}</Words></h2>
          <ol className="mt-10 grid gap-10 md:grid-cols-3 md:gap-8">
            {steps.map((step, i) => (
              <li key={step.title} className="enter grid grid-cols-[112px_minmax(0,1fr)] items-center gap-5 md:block">
                {i === 0 ? (
                  <DiscordInvite rights={BOT_PERMISSIONS.slice(0, 3).map((right) => text(right.name))} words={text(discordInviteWords)} className="origin-top-left max-md:col-span-2 max-md:max-w-sm md:mb-5 md:-rotate-2 md:text-[14px]" />
                ) : (
                  <Prop3D name={step.object} start={2 + i * 4} className="w-28 md:w-64" />
                )}
                <div className={i === 0 ? "max-md:col-span-2" : undefined}>
                  <h3 className="font-display text-2xl font-extrabold md:mt-2 md:text-3xl">
                    <span className="mr-2.5 text-primary">{i + 1}</span>
                    {step.title}
                  </h3>
                  <p className="mt-2 max-w-[36ch] text-foreground/70">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
          <SmartLink link={LINKS.invite} className="btn btn-lg btn-flow mt-12" />
        </section>

        <Apart />

        <section className="wrap pt-32">
          <div className="grid items-end gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
            <h2 className="text-4xl font-extrabold sm:text-6xl"><Words>{text({ en: "Run it all from your browser.", de: "Alles vom Browser aus steuern." })}</Words></h2>
            <p className="text-lg text-foreground/70">
              {text({
                en: "See what is playing, sort the queue, decide who is a DJ. The Control Panel belongs to every plan, on your phone as well.",
                de: "Sieh, was gerade läuft, sortiere die Warteschlange, bestimme, wer DJ ist. Das Control Panel gehört zu jedem Plan, auch auf dem Handy.",
              })}
            </p>
          </div>
          <div className="enter relative mt-10">
            <Assemble><Shot name="panel-player" alt={text({ en: "Player and queue in the Control Panel", de: "Player und Warteschlange im Control Panel" })} className="w-full" /></Assemble>
            <Shot name="panel-player-phone" phone alt={text({ en: "The same player on a phone", de: "Derselbe Player auf dem Handy" })} className="absolute -bottom-10 right-3 w-[27%] max-w-[230px] rounded-2xl border-4 border-[#24242a] shadow-2xl shadow-black sm:right-8" />
          </div>
          <Link href="/control-panel" className="btn btn-line mt-16 sm:mt-10">
            {text({ en: "Open the Control Panel", de: "Control Panel öffnen" })}
          </Link>
          <LiveNumbers metrics={metrics} className="mt-14" />
        </section>

        <section className="wrap grid items-center gap-10 pt-32 lg:grid-cols-2 lg:gap-16">
          <div className="enter space-y-4">
            <BotMessage command="/queue" title={text({ en: "Queue", de: "Warteschlange" })}>
              <QueueList />
            </BotMessage>
            <BotMessage command="/dj add-role @Crew" title={text({ en: "The role Crew can now skip, stop and sort.", de: "Die Rolle Crew darf jetzt überspringen, stoppen und sortieren." })} tint="#a874ff" className="lg:ml-16" />
          </div>
          <div>
            <h2 className="text-4xl font-extrabold sm:text-5xl"><Words>{text({ en: "Everyone adds, DJs decide.", de: "Alle wünschen, DJs entscheiden." })}</Words></h2>
            <p className="mt-5 max-w-[50ch] text-lg text-foreground/70">
              {text({
                en: "Friends put their songs into one queue. Give your crew the DJ role and only they can skip, stop or change the order.",
                de: "Freunde legen ihre Lieder in eine gemeinsame Warteschlange. Gib deiner Crew die DJ-Rolle, und nur sie kann überspringen, stoppen oder umsortieren.",
              })}
            </p>
            <SmartLink link={LINKS.commands} className="btn btn-line mt-7">
              {commandCount > 0
                ? text({ en: `All ${commandCount} commands`, de: `Alle ${commandCount} Befehle` })
                : text({ en: "All commands", de: "Alle Befehle" })}
              <ArrowRight size={18} />
            </SmartLink>
          </div>
        </section>

        <div className="mt-28 overflow-hidden border-y border-border py-6" aria-label={text({ en: "Also included", de: "Auch dabei" })}>
          <ul className="strip flex w-max">
            {[...everyday, ...everyday].map((item, i) => (
              <li key={i} aria-hidden={i >= everyday.length} className="font-display flex items-center whitespace-nowrap text-2xl font-bold text-foreground/85 sm:text-3xl">
                {item}
                <span className="mx-7 size-2.5 rounded-full bg-primary" />
              </li>
            ))}
          </ul>
        </div>

        <section className="wrap pt-28">
          <h2 className="max-w-[18ch] text-4xl font-extrabold sm:text-6xl"><Words>{text({ en: "What is your server about?", de: "Worum geht es auf deinem Server?" })}</Words></h2>
          <ul className="mt-10 grid gap-4 md:grid-cols-6">
            {places.map((place, i) => (
              <li key={place.href} className={["md:col-span-4", "md:col-span-2", "md:col-span-6"][i]}>
                <Link href={place.href} className={`group relative flex h-full min-h-72 flex-col justify-end overflow-hidden rounded-2xl p-6 sm:p-8 ${["bg-[#6d3bd1] text-white", "bg-[#4a2494] text-white", "bg-[#2b1459] text-white md:min-h-64"][i]}`}>
                  <Prop3D name={place.object} className={`absolute transition-transform duration-500 group-hover:-translate-y-2 ${["-right-6 -top-8 w-72 sm:-top-6 sm:w-80", "-right-5 -top-6 w-56 md:-top-4 md:w-48", "-right-4 -top-14 w-56 sm:-top-10 sm:w-80"][i]}`} />
                  <span className="font-display relative block text-3xl font-extrabold sm:text-4xl">{text(place.label)}</span>
                  <span className="relative mt-1.5 block max-w-[34ch] text-lg opacity-90">{place.line}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="wrap pt-28">
          <h2 className="text-4xl font-extrabold sm:text-6xl"><Words>{text({ en: "Free. Or a bit more.", de: "Kostenlos. Oder etwas mehr." })}</Words></h2>
          <p className="mb-8 mt-4 max-w-[56ch] text-lg text-foreground/70">
            {text({ en: "Most servers are fine with Free. If yours grows, you upgrade that one server and cancel whenever you like.", de: "Vielen Servern reicht Free. Wächst deiner, buchst du für diesen einen Server mehr dazu und kündigst, wann du willst." })}
          </p>
          <Plans compact paymentsEnabled={paymentsEnabled()} />
        </section>

        <ReviewWall className="wrap pt-28" atLeast={1} />

        <section className="wrap grid items-center gap-10 pt-28 md:grid-cols-[minmax(0,1fr)_380px]">
          <div>
            <h2 className="max-w-[18ch] text-4xl font-extrabold sm:text-5xl"><Words>{text({ en: "Stuck? Ask people who run servers too.", de: "Kommst du nicht weiter? Frag Leute mit eigenem Server." })}</Words></h2>
            <p className="mt-4 max-w-[54ch] text-lg text-foreground/70">
              {text({
                en: "On our Discord server you reach the developer directly, hear about new versions first and can say what should come next.",
                de: "Auf unserem Discord-Server erreichst du den Entwickler direkt, erfährst zuerst von neuen Versionen und kannst mitreden, was als Nächstes kommt.",
              })}
            </p>
          </div>
          <DiscordWidget />
        </section>

        <Finale />
      </main>
      <Footer />
    </div>
  )
}
