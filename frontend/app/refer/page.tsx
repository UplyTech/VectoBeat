import Footer from "@/components/footer"
import Navigation from "@/components/navigation"
import { InquiryForm } from "@/components/forms/inquiry-form"
import { PageHeader } from "@/components/site/page-header"
import { Spread } from "@/components/site/spread"
import { buildPageMetadata, siteUrl } from "@/lib/seo"
import { getText } from "@/lib/ui-language-server"

export async function generateMetadata() {
  const text = await getText()
  return buildPageMetadata({
    title: text({ en: "Invite and earn | VectoBeat, the Discord music bot", de: "Einladen und Pro bekommen | VectoBeat" }),
    description: text({ en: "Bring VectoBeat to other servers and get Pro time for yours. Partner programme for creators, bot lists and communities.", de: "Bring VectoBeat auf andere Server und bekomm Pro-Zeit für deinen. Partnerprogramm für Creator, Botlisten und Communitys." }),
    path: "/refer",
    language: text.language,
  })
}

export default async function ReferPage() {
  const text = await getText()
  const ways = text({
    en: [
      ["You run a server", "Friends with their own server invite the bot through you, and your server gets Pro time in return."],
      ["You make videos or streams", "Your viewers get a link of your own, and you see how many servers it brought."],
      ["You run a bot list or a community", "We introduce each other: logo, link and a word about what you do."],
    ],
    de: [
      ["Du hast einen Server", "Freunde mit eigenem Server holen sich den Bot über dich, dein Server bekommt dafür Pro-Zeit."],
      ["Du machst Videos oder Streams", "Deine Zuschauer bekommen einen eigenen Link von dir, und du siehst, wie viele Server er gebracht hat."],
      ["Du betreibst eine Botliste oder Community", "Wir stellen uns gegenseitig vor: Logo, Link und ein Wort dazu, was du machst."],
    ],
  })
  return (
    <div className="overflow-x-clip">
      <Navigation />
      <main>
        <PageHeader
          ground="orange"
          object="headphones"
          title={text({ en: "Bring a server, get Pro.", de: "Bring einen Server, bekomm Pro." })}
          intro={text({ en: "Whoever recommends VectoBeat should get something out of it. The programme is about to start, and you can already sign up.", de: "Wer VectoBeat empfiehlt, soll auch etwas davon haben. Das Programm startet bald, anmelden kannst du dich schon jetzt." })}
          actions={<a href="#join" className="btn btn-lg btn-flow">{text({ en: "Sign up", de: "Anmelden" })}</a>}
        />
        <section className="wrap">
          <dl className="border-t border-border">
            {ways.map(([title, body]) => (
              <div key={title} className="grid gap-x-10 gap-y-1.5 border-b border-border py-6 md:grid-cols-[340px_minmax(0,1fr)]">
                <dt className="text-2xl font-semibold">{title}</dt>
                <dd className="text-lg text-foreground/70">{body}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section className="wrap pt-28">
          <h2 className="mb-8 text-4xl font-extrabold sm:text-5xl">{text({ en: "Tell your friends today", de: "Sag es deinen Freunden schon heute" })}</h2>
          <Spread origin={siteUrl} />
        </section>
        <section id="join" className="wrap grid scroll-mt-20 gap-x-14 gap-y-8 pt-28 lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)]">
          <div>
            <h2 className="text-4xl font-extrabold sm:text-5xl">{text({ en: "Count me in", de: "Ich bin dabei" })}</h2>
            <p className="mt-4 text-lg text-foreground/70">{text({ en: "We write to you as soon as your link is ready. With it you also get the exact terms.", de: "Wir melden uns, sobald dein Link bereit ist. Dann bekommst du auch die genauen Bedingungen." })}</p>
          </div>
          <InquiryForm
            topic="partner"
            subject="Partner programme"
            extras={[{ name: "channel", label: { en: "Your server, channel or website", de: "Dein Server, Kanal oder deine Website" }, placeholder: { en: "Link", de: "Link" } }]}
            message={{ label: { en: "Who do you want to reach?", de: "Wen möchtest du erreichen?" }, placeholder: { en: "e.g. a gaming community with 2,000 members", de: "z. B. eine Gaming-Community mit 2.000 Mitgliedern" } }}
            button={{ en: "Sign up", de: "Anmelden" }}
          />
        </section>
      </main>
      <Footer />
    </div>
  )
}
