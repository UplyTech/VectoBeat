export const dynamic = "force-dynamic"

import { CommandBrowser } from "@/components/command-browser"
import Footer from "@/components/footer"
import Navigation from "@/components/navigation"
import { ClosingCta } from "@/components/site/closing-cta"
import { PageHeader } from "@/components/site/page-header"
import { getBotCommands } from "@/lib/commands"
import { buildPageMetadata } from "@/lib/seo"
import { getText } from "@/lib/ui-language-server"

export const metadata = buildPageMetadata({
  title: "Commands | VectoBeat, the Discord music bot",
  description: "Every slash command of VectoBeat with a short explanation: /play, /queue, /loop, /playlist, DJ roles, settings and more.",
  path: "/commands",
  keywords: ["discord music bot commands", "vectobeat commands", "discord slash commands music"],
})

export default async function CommandsPage() {
  const [text, groups] = await Promise.all([getText(), getBotCommands()])
  const total = groups.reduce((sum, group) => sum + group.commands.length, 0)

  return (
    <div>
      <Navigation />
      <main>
        <PageHeader
          object="gamepad"
          title={total > 0 ? text({ en: `${total} commands. You need one.`, de: `${total} Befehle. Du brauchst einen.` }) : text({ en: "All commands", de: "Alle Befehle" })}
          intro={text({ en: "Start with /play. The rest is here for the evening it gets bigger. Tap a command to copy it.", de: "Fang mit /play an. Der Rest ist für den Abend, an dem es größer wird. Tippe auf einen Befehl, um ihn zu kopieren." })}
        />
        <div className="wrap">
          <CommandBrowser groups={groups} />
        </div>
        <ClosingCta />
      </main>
      <Footer />
    </div>
  )
}
