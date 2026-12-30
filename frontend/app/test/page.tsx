import Image from "next/image"
import Link from "next/link"
import { TesterForm } from "@/components/community/tester-form"
import Footer from "@/components/footer"
import Navigation from "@/components/navigation"
import { PageHeader } from "@/components/site/page-header"
import { getBotGuildPresence } from "@/lib/bot-status"
import { orEmpty } from "@/lib/community/core"
import { testEnds, testerNames, testerOf, testOpen, TEST_DAYS } from "@/lib/community/testers"
import { getViewer } from "@/lib/community/viewer"
import { buildPageMetadata } from "@/lib/seo"
import { DISCORD_SERVER_URL } from "@/lib/site-links"
import { getText } from "@/lib/ui-language-server"

export const dynamic = "force-dynamic"

export async function generateMetadata() {
  const text = await getText()
  return buildPageMetadata({
    title: text({ en: "Test VectoBeat with us | VectoBeat", de: "VectoBeat mit uns testen | VectoBeat" }),
    description: text({ en: "Try new things on your Discord server before everybody else and tell us what goes wrong. Your server has Pro for as long as the test runs.", de: "Probier Neues auf deinem Discord-Server vor allen anderen aus und sag uns, was schiefgeht. Dein Server hat Pro, solange der Test läuft." }),
    path: "/test",
    language: text.language,
  })
}

export default async function TestPage() {
  const [text, viewer, withBot, names] = await Promise.all([getText(), getViewer(), getBotGuildPresence().catch(() => new Set<string>()), orEmpty(testerNames(), [])])
  const own = viewer ? await orEmpty((async () => testerOf(viewer.id))(), null) : null
  const guilds = (viewer?.user?.guilds ?? []).filter((guild) => guild.isAdmin && withBot.has(guild.id)).map(({ id, name }) => ({ id, name }))
  const open = testOpen()
  const ends = testEnds()
  const until = ends ? new Intl.DateTimeFormat(text.locale, { dateStyle: "long", timeZone: "Europe/Berlin" }).format(ends) : null

  const you = [
    text({ en: "You use VectoBeat the way you always do. New things arrive on your server first.", de: "Du nutzt VectoBeat wie immer. Neues kommt zuerst auf deinen Server." }),
    text({ en: "If something breaks or is hard to understand, you tell us. A sentence and a picture are enough.", de: "Geht etwas kaputt oder ist etwas schwer zu verstehen, sagst du es uns. Ein Satz und ein Bild reichen." }),
    text({ en: "You can stop at any time, here on this page.", de: "Aufhören kannst du jederzeit, hier auf dieser Seite." }),
  ]
  const we = [
    until
      ? text({ en: `Your server has Pro until ${until}. It ends by itself and costs nothing.`, de: `Dein Server hat Pro bis zum ${until}. Es endet von selbst und kostet nichts.` })
      : text({ en: `Your server has Pro for ${TEST_DAYS} days. It ends by itself and costs nothing.`, de: `Dein Server hat ${TEST_DAYS} Tage lang Pro. Es endet von selbst und kostet nichts.` }),
    text({ en: "The badge “Tried it first” for your profile and a role on our Discord server.", de: "Das Abzeichen „Zuerst probiert“ für dein Profil und eine Rolle auf unserem Discord-Server." }),
    text({ en: "Your name on this page, if you want that.", de: "Dein Name auf dieser Seite, wenn du das möchtest." }),
  ]

  return (
    <div className="min-h-screen">
      <Navigation />
      <main>
        <PageHeader
          title={text({ en: "Break it before others do.", de: "Mach es kaputt, bevor es andere tun." })}
          intro={text({ en: "We are looking for servers that get new things first and say honestly what goes wrong.", de: "Wir suchen Server, die Neues zuerst bekommen und ehrlich sagen, was schiefgeht." })}
          actions={open && <a href="#join" className="btn btn-lg btn-flow">{own ? text({ en: "Look at your sign-up", de: "Deine Anmeldung ansehen" }) : text({ en: "I want to test", de: "Ich will testen" })}</a>}
        />

        <section className="wrap grid gap-x-16 gap-y-12 pb-20 lg:grid-cols-2">
          <div>
            <h2 className="text-3xl font-extrabold sm:text-4xl">{text({ en: "What you do", de: "Was du machst" })}</h2>
            <ul className="mt-5 space-y-4 text-lg text-foreground/80">{you.map((line) => <li key={line} className="max-w-[52ch]">{line}</li>)}</ul>
          </div>
          <div>
            <h2 className="text-3xl font-extrabold sm:text-4xl">{text({ en: "What you get", de: "Was du bekommst" })}</h2>
            <ul className="mt-5 space-y-4 text-lg text-foreground/80">{we.map((line) => <li key={line} className="max-w-[52ch]">{line}</li>)}</ul>
          </div>
        </section>

        <section id="join" className="scroll-mt-16 bg-[#2a1156] text-white">
          <div className="wrap grid items-end gap-x-14 lg:grid-cols-[minmax(0,1fr)_380px]">
            <div className="py-16 sm:py-20">
              <h2 className="text-3xl font-extrabold sm:text-5xl">{open ? text({ en: "Sign up", de: "Anmelden" }) : text({ en: "This test is over", de: "Dieser Test ist vorbei" })}</h2>
              {!open ? (
                <p className="mt-4 max-w-[50ch] text-lg text-[#e4d8ff]">{text({ en: "Thank you to everybody who took part. When the next one begins, it says so here and on our Discord server.", de: "Danke an alle, die mitgemacht haben. Wenn der nächste beginnt, steht es hier und auf unserem Discord-Server." })}</p>
              ) : !viewer ? (
                <>
                  <p className="mt-4 max-w-[50ch] text-lg text-[#e4d8ff]">{text({ en: "Sign in with Discord, then you choose the server you want to test on.", de: "Melde dich mit Discord an, dann wählst du den Server aus, auf dem du testen möchtest." })}</p>
                  <Link href="/login?next=/test" className="btn btn-lg btn-flow mt-7">{text({ en: "Sign in with Discord", de: "Mit Discord anmelden" })}</Link>
                </>
              ) : guilds.length === 0 && !own ? (
                <>
                  <p className="mt-4 max-w-[50ch] text-lg text-[#e4d8ff]">{text({ en: "For that you need a server that you run and that has VectoBeat. Bring the bot in, then come back here.", de: "Dafür brauchst du einen Server, den du leitest und auf dem VectoBeat ist. Hol den Bot dazu und komm dann hierher zurück." })}</p>
                  <Link href="/welcome" className="btn btn-lg btn-flow mt-7">{text({ en: "Get it on my server", de: "Auf meinen Server holen" })}</Link>
                </>
              ) : <TesterForm key={own?.state} guilds={guilds} own={own} />}
            </div>
            <Image src="/3d/skull-oops.webp" alt="" width={760} height={760} className="w-56 justify-self-end max-lg:hidden lg:w-full" />
          </div>
        </section>

        <section className="wrap py-20">
          <h2 className="text-3xl font-extrabold sm:text-4xl">{text({ en: "They test with us", de: "Sie testen mit" })}</h2>
          {names.length > 0 ? (
            <ul className="mt-6 flex flex-wrap gap-x-7 gap-y-2 text-xl font-semibold">{names.map((name, index) => <li key={`${name}${index}`} className="break-words">{name}</li>)}</ul>
          ) : (
            <p className="mt-4 max-w-[54ch] text-lg text-foreground/75">{text({ en: "Nobody yet who wants to be named. The first place on this list is free.", de: "Noch niemand, der genannt werden möchte. Der erste Platz auf dieser Liste ist frei." })}</p>
          )}
          <p className="mt-10 max-w-[60ch] text-foreground/75">
            {text({ en: "Something went wrong? ", de: "Etwas ist schiefgegangen? " })}
            <Link href="/support-desk" className="text-primary underline underline-offset-4">{text({ en: "Write to support", de: "Schreib dem Support" })}</Link>
            {text({ en: " or say it on ", de: " oder sag es auf " })}
            <a href={DISCORD_SERVER_URL} target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-4">{text({ en: "our Discord server", de: "unserem Discord-Server" })}</a>.
          </p>
        </section>
      </main>
      <Footer />
    </div>
  )
}
