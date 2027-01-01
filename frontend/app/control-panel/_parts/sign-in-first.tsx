"use client"

/** Asks to sign in. */
import Navigation from "@/components/navigation"
import Footer from "@/components/footer"
import { Shot } from "@/components/site/shot"
import { PageHeader } from "@/components/site/page-header"
import { T } from "@/components/site/t"
import { useText } from "@/lib/ui-language"
import { MAIN_CONTENT_ID } from "./subscription"

export const SignInFirst = ({ authError, loginHref }: { authError: string | null; loginHref: string }) => {
  const text = useText()

  return (
    <div>
      <Navigation />
      <main id={MAIN_CONTENT_ID}>
        <PageHeader
          object="lock"
          title={text({ en: "The Control Panel is behind this door.", de: "Hinter dieser Tür liegt das Control Panel." })}
          intro={authError ? <T>{authError}</T> : text({ en: "Sign in with Discord. You then see all servers you manage.", de: "Melde dich mit Discord an. Dann siehst du alle Server, die du verwaltest." })}
          actions={<a href={loginHref || "#"} className="btn btn-lg btn-flow">
            {text({ en: "Sign in with Discord", de: "Mit Discord anmelden" })}
          </a>} />
        <div className="wrap">
          <Shot name="panel-player" alt={text({ en: "Player in the Control Panel", de: "Player im Control Panel" })} className="w-full rounded-xl border border-border" />
        </div>
      </main>
      <Footer />
    </div>
  )
}
