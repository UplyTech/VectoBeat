/** The Control Panel in pictures. */
import type { PageText } from "@/lib/ui-language-server"
import { Shot } from "@/components/site/shot"
import Link from "next/link"
import { Assemble } from "@/components/site/assemble"
import { LiveNumbers } from "@/components/site/live-numbers"
import { Words } from "@/components/site/words"
import type { HomeMetrics } from "@/lib/metrics"

export const HomePanel = ({ text, metrics }: { text: PageText; metrics: HomeMetrics | null }) => (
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
)
