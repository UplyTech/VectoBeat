import { buildPageMetadata } from "@/lib/seo"
import { getText } from "@/lib/ui-language-server"

export async function generateMetadata() {
  const text = await getText()
  return buildPageMetadata({
    title: text({ en: "Local mode", de: "Lokaler Modus" }),
    description: text({ en: "This copy of the website only answers in its own network.", de: "Diese Kopie der Website antwortet nur im eigenen Netz." }),
    path: "/local-mode",
    noindex: true,
    language: text.language,
  })
}

/** Shown instead of every page to people from outside while the website has no licence (see proxy.ts). */
export default async function LocalModePage() {
  const text = await getText()
  return (
    <main className="wrap flex min-h-dvh max-w-3xl flex-col justify-center py-16">
      <h1 className="text-4xl font-extrabold sm:text-6xl">{text({ en: "This copy has no licence.", de: "Diese Kopie hat keine Lizenz." })}</h1>
      <p className="mt-5 text-lg text-foreground/75">
        {text({ en: "Somebody is running the code of VectoBeat here. Without a licence from UplyTech it only answers on their own computer and in their own network.", de: "Hier betreibt jemand den Code von VectoBeat. Ohne Lizenz von UplyTech antwortet er nur auf dem eigenen Computer und im eigenen Netz." })}
      </p>
      <p className="mt-8 flex flex-wrap gap-3">
        <a href="https://vectobeat.uplytech.de" className="btn btn-lg btn-flow">{text({ en: "To the real VectoBeat", de: "Zum echten VectoBeat" })}</a>
        <a href="https://vectobeat.uplytech.de/licence" className="btn btn-lg btn-line">{text({ en: "Ask for a licence", de: "Lizenz anfragen" })}</a>
      </p>
    </main>
  )
}
