export const dynamic = "force-dynamic"

import { Words } from "@/components/site/words"
import Footer from "@/components/footer"
import Navigation from "@/components/navigation"
import { ClosingCta } from "@/components/site/closing-cta"
import { LiveNumbers } from "@/components/site/live-numbers"
import { Band, Head, Photo, Slips } from "@/components/site/blocks"
import { PageHeader } from "@/components/site/page-header"
import { SmartLink } from "@/components/site/smart-link"
import { COMPANY_WEBSITE } from "@/lib/legal/company"
import { getSiteNumbers } from "@/lib/site-numbers"
import { buildPageMetadata } from "@/lib/seo"
import { LINKS } from "@/lib/site-links"
import { getText } from "@/lib/ui-language-server"

export async function generateMetadata() {
  const text = await getText()
  return buildPageMetadata({
    title: text({ en: "About | VectoBeat, the Discord music bot", de: "Über uns | VectoBeat, der Musikbot für Discord" }),
    description: text({ en: "Who builds VectoBeat, why it exists and what it runs on. An open project by UplyTech.", de: "Wer VectoBeat entwickelt, warum es den Bot gibt und worauf er läuft. Ein offenes Projekt von UplyTech." }),
    path: "/about",
    keywords: ["about vectobeat", "uplytech", "discord music bot source code"],
    language: text.language,
  })
}

export default async function AboutPage() {
  const [text, metrics] = await Promise.all([getText(), getSiteNumbers().then((numbers) => numbers?.home ?? null)])

  const promises = text({
    en: [
      ["You can look inside", "The source code is on GitHub. Anyone can read it, report a bug or suggest a change."],
      ["Real numbers", "What the statistics page shows comes straight from the running bot. If something is down, you see it there."],
      ["Little data", "We store what the bot needs for your server. You export or delete it in your account."],
      ["One developer you can reach", "Questions land with the person who wrote the code, not in a queue of canned answers."],
    ],
    de: [
      ["Du kannst hineinschauen", "Der Quellcode liegt auf GitHub. Jeder kann ihn lesen, einen Fehler melden oder eine Änderung vorschlagen."],
      ["Echte Zahlen", "Was die Statistikseite zeigt, kommt direkt vom laufenden Bot. Fällt etwas aus, siehst du es dort."],
      ["Wenig Daten", "Wir speichern, was der Bot für deinen Server braucht. In deinem Konto kannst du es exportieren oder löschen."],
      ["Ein Entwickler, den du erreichst", "Fragen landen bei dem, der den Code geschrieben hat, nicht bei Textbausteinen."],
    ],
  })

  const stack = text({
    en: [
      ["The bot", "Python 3.11 with discord.py. It splits itself into shards as the number of servers grows."],
      ["The music", "Lavalink v4 fetches and plays the songs, with fades between them and automatic reconnects."],
      ["This website", "Next.js 16, React 19, TypeScript and Tailwind CSS."],
      ["The data", "MySQL through Prisma, Redis for everything that has to be quick."],
      ["Payment", "Stripe. We never see your card."],
      ["Running it", "Docker Compose, tests and builds through GitHub Actions."],
    ],
    de: [
      ["Der Bot", "Python 3.11 mit discord.py. Mit der Zahl der Server teilt er sich selbst in Shards auf."],
      ["Die Musik", "Lavalink v4 holt und spielt die Lieder, mit Überblendung und automatischem Neuverbinden."],
      ["Diese Website", "Next.js 16, React 19, TypeScript und Tailwind CSS."],
      ["Die Daten", "MySQL über Prisma, Redis für alles, was schnell gehen muss."],
      ["Die Bezahlung", "Stripe. Deine Karte sehen wir nie."],
      ["Der Betrieb", "Docker Compose, Tests und Builds über GitHub Actions."],
    ],
  })

  return (
    <div className="overflow-x-clip">
      <Navigation />
      <main>
        <PageHeader
          scene="sofa" form="poster"
          title={text({ en: "Built because other bots kept stopping.", de: "Entstanden, weil andere Bots ständig ausfielen." })}
          intro={text({ en: "VectoBeat started in a voice channel where the music broke off once again. Today it is a bot, a control panel and an open project.", de: "VectoBeat begann in einem Sprachkanal, in dem die Musik wieder einmal abbrach. Heute ist es ein Bot, ein Control Panel und ein offenes Projekt." })}
        />

        <section className="wrap grid items-start gap-x-16 gap-y-12 pb-24 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <div className="max-w-[64ch] space-y-5 text-xl leading-relaxed text-foreground/85">
            <h2 className="text-4xl font-extrabold text-foreground sm:text-6xl"><Words>{text({ en: "The story", de: "Die Geschichte" })}</Words></h2>
            <p>{text({ en: "There were plenty of music bots. They lagged, went offline without a word, or put the volume control behind a paywall.", de: "Musikbots gab es genug. Sie ruckelten, gingen wortlos offline oder verlangten Geld für den Lautstärkeregler." })}</p>
            <p>{text({ en: "So we wrote our own. First for one server, then for friends, then with a control panel, because nobody wants to learn fifty commands to change one setting.", de: "Also haben wir einen eigenen geschrieben. Erst für einen Server, dann für Freunde, dann mit einem Control Panel, denn niemand will fünfzig Befehle lernen, um eine Einstellung zu ändern." })}</p>
            <p>
              {text({ en: "VectoBeat is a project of ", de: "VectoBeat ist ein Projekt von " })}
              <a href={COMPANY_WEBSITE} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary underline underline-offset-4">
                UplyTech
              </a>
              {text({ en: ". The lead developer is VectoDE, who you also meet on the Discord server.", de: ". Hauptentwickler ist VectoDE, den du auch auf dem Discord-Server triffst." })}
            </p>
          </div>
          <Photo scene="workshop" tilt={-1.6} caption={text({ en: "Quality control. He takes it seriously.", de: "Qualitätskontrolle. Er nimmt das ernst." })} className="lg:mt-20" />
        </section>

        <Band tone="violet">
          <Head title={text({ en: "What we stick to", de: "Woran wir uns halten" })} />
          <Slips items={promises} className="mt-10" />
          <div className="mt-10 flex flex-wrap gap-3">
            <SmartLink link={LINKS.github} className="btn btn-line" />
            <SmartLink link={LINKS.roadmap} className="btn btn-line" />
          </div>
        </Band>

        <LiveNumbers metrics={metrics} className="wrap py-24" />

        <Band tone="violet">
          <Head
            title={text({ en: "Under the hood", de: "Unter der Haube" })}
            body={
              <SmartLink link={LINKS.technology} className="font-semibold text-primary underline underline-offset-4">
                {text({ en: "Every library with its licence", de: "Alle Bibliotheken mit Lizenz" })}
              </SmartLink>
            }
          />
          <dl className="mt-10 grid gap-x-14 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            {stack.map(([title, body]) => (
              <div key={title}>
                <dt className="font-display text-2xl font-extrabold">{title}</dt>
                <dd className="mt-1.5 text-lg">{body}</dd>
              </div>
            ))}
          </dl>
        </Band>

        <ClosingCta title={text({ en: "Come over and say hello.", de: "Komm vorbei und sag Hallo." })} object="bubble" second={LINKS.discord} flush />
      </main>
      <Footer />
    </div>
  )
}
