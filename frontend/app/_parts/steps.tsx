/** Three steps to the first song. */
import type { PageText } from "@/lib/ui-language-server"
import { DiscordInvite } from "@/components/site/discord-invite"
import { Prop3D, type PropName } from "@/components/site/prop-3d"
import { SmartLink } from "@/components/site/smart-link"
import { Words } from "@/components/site/words"
import { BOT_PERMISSIONS } from "@/lib/bot-permissions"
import { discordInviteWords } from "@/lib/invite-words"
import { LINKS } from "@/lib/site-links"

export const HomeSteps = ({ text, steps }: { text: PageText; steps: { object: PropName; title: string; body: string }[] }) => (
  <section className="wrap pt-28">
    <h2 className="max-w-[16ch] text-4xl font-extrabold sm:text-6xl"><Words>{text({ en: "Three steps, then it plays.", de: "Drei Schritte, dann läuft's." })}</Words></h2>
    <ol className="mt-10 grid gap-10 md:grid-cols-3 md:gap-8">
      {steps.map((step, i) => (
        <li key={step.title} className="enter grid grid-cols-[112px_minmax(0,1fr)] items-center gap-5 md:block">
          {i === 0 ? (
            <DiscordInvite rights={BOT_PERMISSIONS.slice(0, 3).map((right) => text(right.name))} words={text(discordInviteWords)} className="origin-top-left max-md:col-span-2 max-md:max-w-sm md:mb-5 md:-rotate-2 md:text-[14px]" />
          ) : (
            <Prop3D name={step.object} start={2 + i * 4} className="w-28 md:w-64" />
          )}
          <div className={i === 0 ? "max-md:col-span-2" : undefined}>
            <h3 className="font-display text-2xl font-extrabold md:mt-2 md:text-3xl">
              <span className="mr-2.5 text-primary">{i + 1}</span>
              {step.title}
            </h3>
            <p className="mt-2 max-w-[36ch] text-foreground/70">{step.body}</p>
          </div>
        </li>
      ))}
    </ol>
    <SmartLink link={LINKS.invite} className="btn btn-lg btn-flow mt-12" />
  </section>
)
