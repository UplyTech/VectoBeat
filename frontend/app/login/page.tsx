import Image from "next/image"
import Link from "next/link"
import { SiDiscord } from "react-icons/si"
import { LanguageSwitch } from "@/components/site/language-switch"
import { buildDiscordLoginUrl } from "@/lib/config"
import { safePath } from "@/lib/safe-path"
import { buildPageMetadata } from "@/lib/seo"
import { legalHref } from "@/lib/ui-language-detect"
import { getText } from "@/lib/ui-language-server"

export async function generateMetadata() {
  const text = await getText()
  return buildPageMetadata({
    title: text({ en: "Sign in | VectoBeat", de: "Anmelden | VectoBeat" }),
    description: text({ en: "Sign in to the VectoBeat Control Panel with Discord.", de: "Melde dich mit Discord im Control Panel von VectoBeat an." }),
    path: "/login",
    noindex: true,
    language: text.language,
  })
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [text, params] = await Promise.all([getText(), searchParams])
  return (
    <main className="grid min-h-dvh lg:grid-cols-2">
      <div className="flex flex-col px-6 py-6 sm:px-12">
        <div className="flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5" aria-label="VectoBeat">
            <Image src="/logo.png" alt="" width={44} height={44} />
            <span className="font-display text-xl font-extrabold">VectoBeat</span>
          </Link>
          <LanguageSwitch />
        </div>
        <div className="my-auto max-w-md py-14">
          <h1 className="text-4xl font-extrabold sm:text-6xl">{text({ en: "Back at the decks.", de: "Zurück ans Pult." })}</h1>
          <p className="mt-5 text-lg text-foreground/75">{text({ en: "Sign in with Discord and you see your servers right away. There is no extra password.", de: "Melde dich mit Discord an, dann siehst du gleich deine Server. Ein eigenes Passwort gibt es nicht." })}</p>
          {params.again && <p role="status" className="mt-5 border-l-2 border-primary pl-4 text-lg">{text({ en: "Discord sent you here, but the sign-in did not begin in this browser or took too long. Press the button once more.", de: "Discord hat dich hergeschickt, aber die Anmeldung hat nicht in diesem Browser begonnen oder zu lange gedauert. Drück noch einmal auf den Knopf." })}</p>}
          <a href={buildDiscordLoginUrl(safePath(params.next))} className="btn btn-lg btn-flow mt-8 w-full sm:w-auto">
            <SiDiscord aria-hidden size={22} /> {text({ en: "Sign in with Discord", de: "Mit Discord anmelden" })}
          </a>
          <p className="mt-6 text-foreground/60">{text({ en: "Discord tells us your name, your picture, your email and which servers you manage. We cannot read messages.", de: "Discord nennt uns deinen Namen, dein Bild, deine E-Mail und welche Server du verwaltest. Nachrichten können wir nicht lesen." })}</p>
        </div>
        <p className="flex flex-wrap gap-x-5 gap-y-1 text-foreground/60">
          <Link href={legalHref("/imprint", text.language)} className="hover:text-foreground">{text({ en: "Legal notice", de: "Impressum" })}</Link>
          <Link href={legalHref("/privacy", text.language)} className="hover:text-foreground">{text({ en: "Privacy policy", de: "Datenschutz" })}</Link>
          <Link href="/support-desk" className="hover:text-foreground">{text({ en: "I cannot sign in", de: "Ich komme nicht rein" })}</Link>
        </p>
      </div>
      <div className="relative hidden overflow-hidden lg:block">
        <Image src="/3d/party.webp" alt="" fill sizes="50vw" className="object-cover object-[42%_50%]" priority />
      </div>
    </main>
  )
}
