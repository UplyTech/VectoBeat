import Image from "next/image"
import Link from "next/link"
import { Scene } from "@/components/blog/scene"
import { Shelf } from "@/components/blog/shelf"
import { SleeveCard } from "@/components/blog/sleeve"
import { linkOf, minutesOf, Story, StoryPicture } from "@/components/blog/story"
import { AUTHOR_WORDS } from "@/components/blog/words"
import Footer from "@/components/footer"
import Navigation from "@/components/navigation"
import { NewsletterSignup } from "@/components/newsletter-signup"
import { publicArticles, upcomingArticles } from "@/lib/blog/public"
import { getText } from "@/lib/ui-language-server"

export const dynamic = "force-dynamic"
export { generateMetadata } from "./metadata"

const FRESH = 5
const SOON = 4

export default async function BlogPage() {
  const text = await getText()
  const [articles, soon] = await Promise.all([publicArticles(text.language), upcomingArticles(text.language, SOON)])
  const [cover, ...rest] = articles
  const fresh = rest.slice(0, FRESH)
  const spoken = rest.find((article) => article.author === "skull")
  const day = new Intl.DateTimeFormat(text.locale, { day: "numeric", month: "long", timeZone: "Europe/Berlin" })
  const weekday = new Intl.DateTimeFormat(text.locale, { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Berlin" })

  return (
    <div className="overflow-x-clip">
      <Navigation />
      <main>
        <section className="on-paper pb-16 pt-24 sm:pb-24 md:pt-28">
          <div className="wrap">
            <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3 border-b-[6px] border-[#1a0b02] pb-3">
              <h1 className="text-[clamp(4.2rem,17vw,14.5rem)] font-black leading-[0.8] tracking-[-0.04em]">{text({ en: "B-Side", de: "B-Seite" })}</h1>
              <p className="max-w-[24ch] pb-1 text-lg font-medium leading-snug sm:text-xl">{text({ en: "The VectoBeat blog. A new record every two days.", de: "Der Blog von VectoBeat. Alle zwei Tage eine neue Platte." })}</p>
            </div>

            {cover ? (
              <Link href={linkOf(cover)} className="group relative mt-10 block sm:mt-14">
                <span className="taped relative block border-[10px] border-white bg-white shadow-[0_26px_60px_rgba(26,11,2,.3)] sm:border-[16px] lg:mr-[14%] lg:-rotate-[0.6deg]"><StoryPicture article={cover} priority sizes="(min-width: 1024px) 1100px, 100vw" className="aspect-[4/3] w-full sm:aspect-video" /></span>
                <span className="relative -mt-10 ml-4 mr-2 block bg-[#ff8a1e] p-6 shadow-[0_18px_40px_rgba(26,11,2,.28)] transition-transform duration-300 group-hover:-translate-y-1.5 motion-reduce:transition-none sm:ml-[34%] sm:p-9 lg:absolute lg:bottom-[-3.5rem] lg:right-0 lg:ml-0 lg:mt-0 lg:w-[46%] lg:rotate-[1.2deg]">
                  <span className="font-display block text-3xl font-extrabold leading-[1.04] [text-wrap:balance] sm:text-5xl">{cover.title}</span>
                  <span className="mt-4 block text-lg leading-snug sm:text-xl">{cover.excerpt}</span>
                  <span className="mt-5 block font-medium">{text(AUTHOR_WORDS[cover.author] ?? { en: cover.author })}, {day.format(new Date(cover.publishedAt))}, {minutesOf(cover.minutes, text)}</span>
                </span>
              </Link>
            ) : (
              <div className="mt-10 grid items-center gap-10 lg:grid-cols-2">
                <Scene id="mixer" text={text} priority className="aspect-video w-full" />
                <p className="text-2xl font-medium">{text({ en: "The needle is about to drop. The first article comes any day now.", de: "Gleich setzt die Nadel auf. Der erste Artikel kommt in den nächsten Tagen." })}</p>
              </div>
            )}
          </div>
        </section>

        {fresh.length > 0 && (
          <section className="bg-[#ff8a1e] py-20 text-[#1a0b02] sm:py-28">
            <div className="wrap">
              <h2 className="text-4xl font-extrabold sm:text-6xl">{text({ en: "Fresh pressings", de: "Frisch gepresst" })}</h2>
              <div className="mt-10 grid gap-x-10 gap-y-14 lg:grid-cols-12">
                {fresh.map((article, index) => <Story key={article.slug} article={article} text={text} big={index === 0} className={index === 0 ? "lg:col-span-7 lg:row-span-2" : index < 3 ? "lg:col-span-5" : "lg:col-span-6"} />)}
              </div>
            </div>
          </section>
        )}

        {spoken && (
          <section className="bg-[#2a1156] pt-16 text-white sm:pt-20">
            <div className="wrap grid items-end gap-x-12 gap-y-8 md:grid-cols-[300px_minmax(0,1fr)]">
              <Image src="/3d/skull-happy.webp" alt="" width={560} height={560} className="order-2 mx-auto w-60 md:order-1 md:w-full" />
              <div className="md:order-2 md:pb-16">
                <p className="text-lg text-[#e4d8ff]">{text({ en: "The skull has something to say", de: "Der Totenkopf hat auch was zu sagen" })}</p>
                <Link href={linkOf(spoken)} className="group mt-3 block">
                  <span className="font-display block max-w-[20ch] text-4xl font-extrabold leading-[1.04] group-hover:text-primary sm:text-6xl">{spoken.title}</span>
                  <span className="mt-5 block max-w-[52ch] text-xl text-[#e4d8ff]">{spoken.excerpt}</span>
                </Link>
              </div>
            </div>
          </section>
        )}

        {(soon.length > 0 || rest.length > 0) && (
          <section className="bg-[#170a2e] py-20 sm:py-28">
            <div className="wrap">
              {rest.length > 0 && (
                <>
                  <h2 className="text-4xl font-extrabold sm:text-6xl">{text({ en: "The whole shelf", de: "Das ganze Regal" })}</h2>
                  <Shelf articles={articles} />
                </>
              )}
              {soon.length > 0 && (
                <div className={rest.length > 0 ? "mt-24" : undefined}>
                  <h2 className="text-3xl font-extrabold sm:text-5xl">{text({ en: "Still in the press", de: "Noch in der Presse" })}</h2>
                  <ul className="mt-9 grid grid-cols-2 gap-x-6 gap-y-12 sm:gap-x-9 lg:grid-cols-4">
                    {soon.map((article) => <li key={article.slug}><SleeveCard soon article={article} note={article.at ? text({ en: `comes on ${weekday.format(new Date(article.at))}`, de: `kommt am ${weekday.format(new Date(article.at))}` }) : text({ en: "comes soon", de: "kommt bald" })} /></li>)}
                  </ul>
                </div>
              )}
            </div>
          </section>
        )}

        <section className="on-paper py-16 sm:py-24">
          <div className="wrap grid items-center gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <Scene id="mail" text={text} sizes="(min-width: 1024px) 620px, 100vw" className="aspect-video w-full -rotate-1 border-[10px] border-white shadow-[0_20px_44px_rgba(26,11,2,.25)]" />
            <NewsletterSignup />
          </div>
          <p className="wrap mt-10 text-lg">{text({ en: "You read with a feed reader? ", de: "Du liest mit einem Feed-Reader? " })}<a href={`/blog/feed.xml?lang=${text.language}`} className="font-semibold text-primary underline underline-offset-4">{text({ en: "Here is the RSS feed", de: "Hier ist der RSS-Feed" })}</a>.</p>
        </section>
      </main>
      <Footer />
    </div>
  )
}
