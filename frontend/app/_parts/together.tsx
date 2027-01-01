/** Everyone adds, DJs decide. */
import type { PageText } from "@/lib/ui-language-server"
import { ArrowRight } from "lucide-react"
import { BotMessage } from "@/components/site/bot-message"
import { QueueList } from "@/components/site/queue-list"
import { SmartLink } from "@/components/site/smart-link"
import { Words } from "@/components/site/words"
import { LINKS } from "@/lib/site-links"

export const HomeTogether = ({ text, commandCount }: { text: PageText; commandCount: number }) => (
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
)
