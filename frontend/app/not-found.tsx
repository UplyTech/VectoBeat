import Link from "next/link"
import Footer from "@/components/footer"
import Navigation from "@/components/navigation"
import { SmartLink } from "@/components/site/smart-link"
import { SkipGamePanel } from "@/components/trouble/skip-game"
import { TorchRoom } from "@/components/trouble/torch-room"
import { LINKS } from "@/lib/site-links"
import { getText } from "@/lib/ui-language-server"

export default async function NotFound() {
  const text = await getText()
  return (
    <div>
      <Navigation />
      <main>
        <TorchRoom>
          <h1 className="max-w-[15ch] text-4xl font-extrabold text-white sm:text-7xl">{text({ en: "Who switched the light off?", de: "Wer hat hier das Licht ausgemacht?" })}</h1>
          <p className="mt-4 max-w-[50ch] text-lg text-white/85">
            {text({ en: "There is no page at this address. It has a typing error in it, or the page has moved.", de: "Unter dieser Adresse gibt es keine Seite. Entweder ist ein Tippfehler drin, oder sie ist umgezogen." })}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/" className="btn btn-lg btn-flow">{text({ en: "To the home page", de: "Zur Startseite" })}</Link>
            <SmartLink link={LINKS.guide} className="btn btn-lg btn-line bg-black/60" />
            <SmartLink link={LINKS.support} className="btn btn-lg btn-line bg-black/60" />
          </div>
        </TorchRoom>
        <section className="wrap pt-24">
          <SkipGamePanel />
        </section>
      </main>
      <Footer />
    </div>
  )
}
