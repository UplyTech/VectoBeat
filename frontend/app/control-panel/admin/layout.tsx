import type { Metadata } from "next"
import type { ReactNode } from "react"
import Footer from "@/components/footer"
import Navigation from "@/components/navigation"
import { PageHeader } from "@/components/site/page-header"
import { TeamFrame } from "@/components/team/frame"
import { teamSession } from "@/lib/team/session"
import { getText } from "@/lib/ui-language-server"

export const metadata: Metadata = { title: "Team", robots: { index: false, follow: false } }

export default async function TeamLayout({ children }: { children: ReactNode }) {
  const answer = await teamSession()
  if (answer.session) return <TeamFrame person={answer.session}>{children}</TeamFrame>
  const text = await getText()
  const guest = answer.reason === "guest"
  return (
    <div>
      <Navigation />
      <main>
        <PageHeader
          object="lock"
          title={text({ en: "This door is for the team.", de: "Diese Tür ist fürs Team." })}
          intro={guest ? text({ en: "Sign in with the Discord account that belongs to the VectoBeat team.", de: "Melde dich mit dem Discord-Konto an, das zum VectoBeat-Team gehört." }) : text({ en: "Your account does not belong to the VectoBeat team. The owner can change that.", de: "Dein Konto gehört nicht zum VectoBeat-Team. Der Besitzer kann das ändern." })}
          actions={
            guest ? (
              // eslint-disable-next-line @next/next/no-html-link-for-pages -- a route, not a page
              <a href="/api/auth/discord/login" className="btn btn-lg btn-flow">{text({ en: "Sign in with Discord", de: "Mit Discord anmelden" })}</a>
            ) : (
              <a href="/control-panel" className="btn btn-lg btn-flow">{text({ en: "To your servers", de: "Zu deinen Servern" })}</a>
            )
          }
        />
      </main>
      <Footer />
    </div>
  )
}
