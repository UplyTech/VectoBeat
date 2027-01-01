import { PageHeader } from "@/components/site/page-header"
import { getText } from "@/lib/ui-language-server"
import { REPOSITORY_URL } from "@/lib/site-links"
import Navigation from "@/components/navigation"
import Footer from "@/components/footer"
import { fetchChangelog } from "@/lib/changelog"
import { toLines, isUpkeep, isSafeUrl } from "./_parts/lines"
import { VersionNotes } from "./_parts/version-notes"

export const dynamic = "force-dynamic"
export { generateMetadata } from "./metadata"

export default async function ChangelogPage() {
  const releases = await fetchChangelog().catch((error) => {
    console.error("[VectoBeat] Failed to load changelog:", error)
    return []
  })
  const text = await getText()
  const dateOf = (value: string) => new Date(value).toLocaleDateString(text.locale, { day: "numeric", month: "long", year: "numeric" })

  return (
    <div>
      <Navigation />
      <main>
        <PageHeader
          scene="tapes" form="split"
          title={text({ en: "What has changed", de: "Was sich geändert hat" })}
          intro={text({ en: "Every version, taken straight from GitHub.", de: "Jede Version, direkt von GitHub. Die Notizen dort sind auf Englisch." })}
          actions={
            <a href={`${REPOSITORY_URL}/releases`} target="_blank" rel="noopener noreferrer" className="btn btn-line">
              {text({ en: "Releases on GitHub", de: "Versionen auf GitHub" })}
            </a>
          }
        />
        <div className="wrap">
          {releases.length === 0 && <p className="text-lg text-foreground/70">{text({ en: "GitHub is not answering right now. Please try again in a few minutes.", de: "GitHub antwortet gerade nicht. Bitte versuch es in ein paar Minuten noch einmal." })}</p>}
          {releases.map((release, index) => {
            const all = toLines(release.changes)
            const lines = all.filter((change) => !isUpkeep(change.text))
            const upkeep = all.filter((change) => isUpkeep(change.text))
            const url = isSafeUrl(release.url)
            return (
              <VersionNotes key={release.id} release={release} index={index} dateOf={dateOf} lines={lines} text={text} upkeep={upkeep} url={url} />
            )
          })}
        </div>
      </main>
      <Footer />
    </div>
  )
}
