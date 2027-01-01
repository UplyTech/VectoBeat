import DiscordWidget from "@/components/discord-widget"
import Footer from "@/components/footer"
import Navigation from "@/components/navigation"
import { Plans } from "@/components/plans"
import { paymentsEnabled } from "@/lib/payments"
import { Apart } from "@/components/site/apart"
import { Finale } from "@/components/site/finale"
import { ScrollColour } from "@/components/site/scroll-colour"
import { Turning } from "@/components/site/turning"
import type { PropName } from "@/components/site/prop-3d"
import { RecordDeck } from "@/components/site/record-deck"
import { ReviewWall } from "@/components/site/review-wall"
import { Room } from "@/components/site/room"
import { Words } from "@/components/site/words"
import { getBotCommands } from "@/lib/commands"
import { getSiteNumbers } from "@/lib/site-numbers"
import { jsonLd } from "@/lib/json-ld"
import { buildPageMetadata, siteUrl } from "@/lib/seo"
import { DISCORD_SERVER_URL, LINKS, REPOSITORY_URL } from "@/lib/site-links"
import { getText } from "@/lib/ui-language-server"
import { HomeHero } from "./_parts/hero"
import { HomeSteps } from "./_parts/steps"
import { HomePanel } from "./_parts/panel"
import { HomeTogether } from "./_parts/together"
import { HomePlaces } from "./_parts/places"

export const dynamic = "force-dynamic"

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
        <HomeHero text={text} />

        <Room />

        <RecordDeck />

        <HomeSteps text={text} steps={steps} />

        <Apart />

        <HomePanel text={text} metrics={metrics} />

        <HomeTogether text={text} commandCount={commandCount} />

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

        <HomePlaces text={text} places={places} />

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
