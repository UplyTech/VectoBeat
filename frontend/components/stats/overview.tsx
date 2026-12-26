"use client"

import Link from "next/link"
import { SmartLink } from "@/components/site/smart-link"
import type { AnalyticsOverview } from "@/lib/metrics"
import { topicWords } from "@/lib/forum-topics"
import { LINKS } from "@/lib/site-links"
import { useLocale, useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"
import { BotChart } from "./bot-chart"
import { GROUND, useMounted, VIOLET } from "./chart"
import { hasVisitChart, readBot, readPages, readVisits } from "./data"
import { Visits } from "./visits"

const H2 = "text-[1.75rem] font-extrabold sm:text-4xl"

/** All sections below the page head. A section without numbers does not appear. */
export function StatsOverview({ data, online }: { data: AnalyticsOverview; online: boolean }) {
  const text = useText()
  const locale = useLocale()
  const mounted = useMounted()
  const number = (value: number) => value.toLocaleString(locale)

  const bot = readBot(data)
  const pages = readPages(data.topPages).slice(0, 6)
  const visited = readVisits(data.userGrowthData, "month", data.updatedAt).length > 0
  const wide = visited && (hasVisitChart(data) || pages.length > 1)
  const { threads = 0, posts = 0, posts24h = 0, topCategories = [] } = data.forumStats ?? {}
  const topics = topCategories.filter((topic) => topic.threads > 0).slice(0, 4)
  const measured = mounted && bot.measuredAt ? new Date(bot.measuredAt).toLocaleString(locale, { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }) : null

  const now = [
    { id: "servers", show: bot.servers > 0, value: number(bot.servers), label: bot.servers === 1 ? text({ en: "server has the bot", de: "Server hat den Bot" }) : text({ en: "servers have the bot", de: "Server haben den Bot" }) },
    { id: "listeners", show: online && bot.listeners > 0, value: number(bot.listeners), label: bot.listeners === 1 ? text({ en: "person is listening", de: "Person hört gerade zu" }) : text({ en: "people are listening", de: "Leute hören gerade zu" }) },
    { id: "response", show: bot.responseMs > 0, value: `${number(bot.responseMs)} ms`, label: text({ en: "until the bot answers", de: "bis der Bot antwortet" }) },
    { id: "uptime", show: bot.uptimePercent > 0, value: (Math.floor(bot.uptimePercent * 100) / 10_000).toLocaleString(locale, { style: "percent", maximumFractionDigits: 2 }), label: text({ en: "of the time online", de: "der Zeit online" }) },
  ].filter((entry) => entry.show)

  return (
    <div className="wrap space-y-20 sm:space-y-28">
      {now.length > 0 && (
        <section>
          <h2 className={H2}>{online ? text({ en: "The bot right now", de: "Der Bot gerade" }) : text({ en: "The bot does not answer", de: "Der Bot antwortet nicht" })}</h2>
          {!online && (
            <p className="mt-3 max-w-[60ch] text-lg text-foreground/75">
              {measured ? text({ en: `These are the last values, from ${measured}.`, de: `Das sind die letzten Werte, vom ${measured}.` }) : text({ en: "These are the last values we have.", de: "Das sind die letzten Werte, die wir haben." })}{" "}
              <Link href={LINKS.status.href} className="text-primary underline underline-offset-4">{text({ en: "Look at the status", de: "Status ansehen" })}</Link>
            </p>
          )}
          <div className={cn("mt-7 overflow-hidden rounded-2xl", GROUND)}>
            <dl className="grid grid-cols-2 gap-px border-b border-border bg-border lg:auto-cols-fr lg:grid-flow-col lg:grid-cols-none">
              {now.map((entry, i) => (
                <div key={entry.id} className={cn("flex flex-col-reverse justify-end bg-[#120e19] px-4 py-6 sm:px-8 sm:py-9", now.length % 2 === 1 && i === now.length - 1 && "col-span-2 lg:col-span-1")}>
                  <dt className="mt-2 text-foreground/70 sm:text-lg">{entry.label}</dt>
                  <dd className="font-display whitespace-nowrap text-[2.1rem] font-extrabold leading-none sm:text-[3.4rem]">{entry.value}</dd>
                </div>
              ))}
            </dl>
            <BotChart history={data.botHistory} />
          </div>
        </section>
      )}

      {wide && (
        <section className={cn("grid gap-x-8 gap-y-14", pages.length > 1 && "lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]")}>
          <div className="min-w-0">
            <h2 className={H2}>{text({ en: "Visits to this website", de: "Besuche auf dieser Website" })}</h2>
            <Visits data={data} />
          </div>
          {pages.length > 1 && (
            <div className="min-w-0">
              <h2 className={H2}>{text({ en: "Read most", de: "Am meisten gelesen" })}</h2>
              <ol className={cn("mt-7 space-y-1 rounded-2xl px-4 py-5 sm:px-8 sm:py-6", GROUND)}>
                {pages.map((page) => (
                  <li key={page.href}>
                    <Link href={page.href} className="group block py-2.5">
                      <span className="flex items-baseline justify-between gap-4 text-lg">
                        <span className="font-semibold group-hover:text-primary">{text(page.label)}</span>
                        <span className="tabular-nums text-foreground/70">{number(page.views)}</span>
                      </span>
                      <span className="mt-2 block h-1.5 rounded-r-full" style={{ width: `${Math.max(1, (page.views / pages[0].views) * 100)}%`, background: VIOLET }} />
                    </Link>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </section>
      )}

      <div className={cn("grid gap-x-16 gap-y-20", [null, null, "lg:grid-cols-2", "lg:grid-cols-3"][1 + Number(threads > 0) + Number(visited && !wide)])}>
        {visited && !wide && (
          <section>
            <h2 className={H2}>{text({ en: "Visits to this website", de: "Besuche auf dieser Website" })}</h2>
            <Visits data={data} />
          </section>
        )}
        {threads > 0 && (
          <section>
            <h2 className={H2}>{text({ en: "What is going on in the forum", de: "Was im Forum los ist" })}</h2>
            <p className="mt-4 max-w-[48ch] text-lg leading-relaxed text-foreground/80">
              {text({
                en: `${number(threads)} ${threads === 1 ? "thread" : "threads"} with ${number(posts)} ${posts === 1 ? "post" : "posts"} so far.`,
                de: `Bisher ${number(threads)} ${threads === 1 ? "Thema" : "Themen"} mit ${number(posts)} ${posts === 1 ? "Beitrag" : "Beiträgen"}.`,
              })}
              {posts24h > 0 &&
                ` ${text({
                  en: `${number(posts24h)} of them ${posts24h === 1 ? "is" : "are"} from the last 24 hours.`,
                  de: `${number(posts24h)} davon ${posts24h === 1 ? "kam" : "kamen"} in den letzten 24 Stunden.`,
                })}`}
            </p>
            {topics.length > 1 && (
              <ul className="mt-5 max-w-md border-t border-border">
                {topics.map((topic) => {
                  const { title } = topicWords(topic)
                  return (
                    <li key={topic.slug} className="border-b border-border">
                      <Link href={`${LINKS.forum.href}/${topic.slug}`} className="flex justify-between gap-6 py-3 text-lg hover:text-primary">
                        <span>{typeof title === "string" ? title : text(title)}</span>
                        <span className="tabular-nums text-foreground/70">{number(topic.threads)}</span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            )}
            <Link href={LINKS.forum.href} className="btn btn-flow mt-7">{text({ en: "Read along in the forum", de: "Im Forum mitlesen" })}</Link>
          </section>
        )}
        <section>
          <h2 className={H2}>{text({ en: "What we count", de: "Was wir zählen" })}</h2>
          <p className="mt-4 max-w-[56ch] text-lg leading-relaxed text-foreground/80">
            {text({
              en: "The bot reports only totals here: no server names, no people, no songs. On the website we count a page only if you agreed in the cookie notice. Our own server does the counting, no other company is involved.",
              de: "Der Bot meldet hier nur Summen: keine Servernamen, keine Personen, keine Songs. Auf der Website zählen wir eine Seite nur, wenn du im Cookie-Hinweis zugestimmt hast. Das macht unser eigener Server, keine andere Firma ist beteiligt.",
            })}
          </p>
          <SmartLink link={LINKS.privacy} className="btn btn-line mt-7" />
        </section>
      </div>
    </div>
  )
}
