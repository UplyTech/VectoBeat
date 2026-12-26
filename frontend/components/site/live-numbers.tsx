import type { HomeMetrics } from "@/lib/metrics"
import { formatCount } from "@/lib/format-number"
import { getText } from "@/lib/ui-language-server"
import { SmartLink } from "./smart-link"
import { LINKS } from "@/lib/site-links"

/** Numbers straight from the running bot. Counts that are still small are left out instead of being dressed up. */
export async function LiveNumbers({ metrics, className }: { metrics: HomeMetrics | null; className?: string }) {
  const text = await getText()
  const totals = metrics?.totals
  if (!totals) return null
  const numbers = [
    { from: 10, value: totals.serverCount, shown: formatCount(totals.serverCount), label: text({ en: "servers with VectoBeat", de: "Server mit VectoBeat" }) },
    { from: 5, value: totals.activeUsers, shown: formatCount(totals.activeUsers), label: text({ en: "listening right now", de: "hören gerade zu" }) },
    { from: 100, value: totals.totalStreams, shown: formatCount(totals.totalStreams), label: text({ en: "songs played", de: "Songs gespielt" }) },
    { from: 100, value: totals.commandsTotal, shown: formatCount(totals.commandsTotal), label: text({ en: "commands answered", de: "Befehle beantwortet" }) },
    { from: 1, value: totals.responseTimeMs, shown: `${Math.round(totals.responseTimeMs || 0)} ms`, label: text({ en: "until the bot answers", de: "bis der Bot antwortet" }) },
    { from: 1, value: totals.uptimeLabel ? 1 : 0, shown: (totals.uptimeLabel ?? "").replace(/\.00%$/, "%").replace(/%$/, text.language === "de" ? " %" : "%").replace(".", text.language === "de" ? "," : "."), label: text({ en: "of the time online", de: "der Zeit online" }) },
  ].filter((entry) => Number(entry.value) >= entry.from)
  if (numbers.length < 2) return null

  return (
    <section className={className}>
      <dl className="flex flex-wrap gap-x-14 gap-y-8">
        {numbers.map((entry) => (
          <div key={entry.label} className="flex flex-col-reverse">
            <dt className="mt-1 text-foreground/65">{entry.label}</dt>
            <dd className="font-display text-5xl font-extrabold tabular-nums sm:text-6xl">{entry.shown}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-6 text-[15px] text-foreground/60">
        {text({ en: "Measured by the bot itself, right now. ", de: "Vom Bot selbst gemessen, gerade eben. " })}
        <SmartLink link={LINKS.stats} className="font-medium text-primary underline underline-offset-4">
          {text({ en: "More numbers", de: "Mehr Zahlen" })}
        </SmartLink>
      </p>
    </section>
  )
}
