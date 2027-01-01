/** The first thing people see, with the demo. */
import type { PageText } from "@/lib/ui-language-server"
import { FilmButton } from "@/components/site/film-button"
import { Rights } from "@/components/site/rights"
import { DiscordDemo } from "@/components/site/discord-demo"
import { SmartLink } from "@/components/site/smart-link"
import { FILM_LENGTHS } from "@/lib/film"
import { LINKS } from "@/lib/site-links"

export const HomeHero = ({ text }: { text: PageText }) => (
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
        <FilmButton lengths={FILM_LENGTHS} />
      </div>
      <Rights className="mt-5" />
    </div>
    <div id="try">
      <p className="mb-3 font-semibold text-foreground/80">{text({ en: "Try it right here. Turn your sound on.", de: "Probier es gleich hier aus. Mach den Ton an." })}</p>
      <DiscordDemo />
    </div>
  </section>
)
