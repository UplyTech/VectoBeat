import { PageHeader } from "@/components/site/page-header"
import { getText } from "@/lib/ui-language-server"
import { REPOSITORY_URL } from "@/lib/site-links"
import Navigation from "@/components/navigation"
import Footer from "@/components/footer"
import Link from "next/link"
import { ChevronDown } from "lucide-react"
import type React from "react"
import { fetchChangelog } from "@/lib/changelog"

export const dynamic = "force-dynamic"
export { generateMetadata } from "./metadata"

const KINDS = [
  { type: "feature", label: { en: "New", de: "Neu" }, tone: "text-primary" },
  { type: "improvement", label: { en: "Better", de: "Besser" }, tone: "text-[#c9a7ff]" },
  { type: "bugfix", label: { en: "Fixed", de: "Behoben" }, tone: "text-[#ffc48a]" },
] as const

/** So many versions are open from the start, the older ones wait folded. */
const OPEN_VERSIONS = 3

const isSafeUrl = (url?: string | null) => {
  if (!url) return null
  try {
    const parsed = new URL(url)
    return parsed.protocol === "https:" ? parsed.href : null
  } catch {
    return null
  }
}

const extractAndLinkCommits = (text: string) => {
  const commitRegex = /\b([a-f0-9]{7,40})\b/g
  const parts: (string | React.ReactElement)[] = []
  let lastIndex = 0
  let match: RegExpExecArray | null

  while ((match = commitRegex.exec(text)) !== null) {
    const [hash] = match
    const start = match.index
    if (start > lastIndex) {
      parts.push(text.slice(lastIndex, start))
    }
    const rawCommitUrl = `https://github.com/UplyTech/VectoBeat/commit/${hash}`
    const safeCommitUrl = isSafeUrl(rawCommitUrl)
    parts.push(
      <a
        key={`commit-${match.index}-${hash}`}
        href={safeCommitUrl ?? "#"}
        target={safeCommitUrl ? "_blank" : undefined}
        rel={safeCommitUrl ? "noopener noreferrer" : undefined}
        className="inline-flex min-h-6 items-center gap-1 px-2 py-0.5 bg-primary/20 hover:bg-primary/30 text-primary rounded font-mono text-xs transition-colors duration-200"
      >
        <span>{hash.slice(0, 7)}</span>
        <span aria-hidden className="text-xs">↗</span>
      </a>,
    )
    lastIndex = start + hash.length
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex))
  }

  return parts
}

/** Commit subjects as readable lines: no prefixes, handles or link leftovers. */
const readable = (text: string) =>
  text
    .replace(/@?\[@?[\w-]+(\[bot\])?\]\(https?:[^)]*\)|@[\w-]+(\[bot\])?/g, "")
    .replace(/ @\s*$/, "")
    .replace(/^(feat|fix|chore|refactor|docs|ci|build|perf|test|style)(\([^)]*\))?!?:\s*/i, "")
    .replace(/\s*\S*(?:…|\.\.\.(?= |$))/g, " …")
    .replace(/\*\*|`/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^./, (letter) => letter.toUpperCase())
const isNoise = (text: string) => /^(remerge|development|version|hotfix version|v?\d)/i.test(text) || /CURRENT_TAG/.test(text) || text.length < 8

/** New versions of building blocks: true, but nothing anybody notices. They wait behind one line. */
const isUpkeep = (text: string) =>
  /^(bump|\[snyk\]|upgrade|update .* (requirement|dependenc)|deps\b|remove .* from|normali[sz]e|rename .* env)/i.test(text) ||
  /\b(traefik|docker|rsync|vercel|code scanning|workflows?|ci|lint|contract tests?|concurrency tests?|simulations|dependency)\b/i.test(text)

const toLines = (changes: Array<{ type: string; text: string }>) => {
  const seen = new Set<string>()
  return changes
    // A bold line without a sentence is only a heading inside the notes.
    .filter((change) => !/^\*\*[^*]+\*\*:?$/.test(change.text.trim()))
    .map((change) => ({ ...change, text: readable(change.text) }))
    .filter((change) => {
      if (isNoise(change.text) || seen.has(change.text)) return false
      seen.add(change.text)
      return true
    })
}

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
              <details key={release.id} open={index < OPEN_VERSIONS} className="group/version mb-3 bg-card sm:mb-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-5 p-5 sm:px-9 sm:py-7">
                  <h2 className="min-w-0 wrap-break-word text-2xl font-extrabold sm:text-3xl">
                    {release.title}
                    <span className="mt-1.5 block font-sans text-base font-normal tracking-normal text-foreground/70">
                      {release.publishedAt && dateOf(release.publishedAt)}
                      {lines.length > 0 && <span className="group-open/version:hidden">{text({ en: `, ${lines.length} ${lines.length === 1 ? "change" : "changes"}`, de: `, ${lines.length} ${lines.length === 1 ? "Änderung" : "Änderungen"}` })}</span>}
                    </span>
                  </h2>
                  <ChevronDown aria-hidden size={26} className="shrink-0 text-primary transition-transform duration-200 group-open/version:rotate-180" />
                </summary>
                <div className="grid gap-7 px-5 pb-6 sm:px-9 sm:pb-9">
                  {KINDS.map((kind) => {
                    const own = lines.filter((change) => change.type === kind.type)
                    return own.length === 0 ? null : (
                      <section key={kind.type} className="grid gap-x-8 gap-y-2 sm:grid-cols-[7rem_minmax(0,1fr)]">
                        <h3 className={`font-sans text-lg font-semibold ${kind.tone}`}>{text(kind.label)}</h3>
                        <ul className="space-y-2">
                          {own.map((change) => <li key={change.text} className="max-w-[72ch] break-words text-lg text-foreground/85">{extractAndLinkCommits(change.text)}</li>)}
                        </ul>
                      </section>
                    )
                  })}
                  {lines.length === 0 && <p className="text-lg text-foreground/70">{text({ en: "Maintenance without separate notes.", de: "Wartung ohne eigene Notizen." })}</p>}
                  <div className="flex flex-wrap items-start gap-x-8 gap-y-1">
                    {upkeep.length > 0 && (
                      <details className="group/upkeep min-w-0">
                        <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-2 font-semibold text-foreground/75 hover:text-foreground">
                          <ChevronDown aria-hidden size={18} className="transition-transform group-open/upkeep:rotate-180" />
                          {text({ en: `${upkeep.length} ${upkeep.length === 1 ? "change" : "changes"} under the hood`, de: `${upkeep.length} ${upkeep.length === 1 ? "Änderung" : "Änderungen"} unter der Haube` })}
                        </summary>
                        <ul className="mt-2 space-y-1.5 text-foreground/70">
                          {upkeep.map((change) => <li key={change.text} className="break-words">{extractAndLinkCommits(change.text)}</li>)}
                        </ul>
                      </details>
                    )}
                    {url && (
                      <Link href={url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-4">
                        {text({ en: "This version on GitHub", de: "Diese Version auf GitHub" })}
                      </Link>
                    )}
                  </div>
                </div>
              </details>
            )
          })}
        </div>
      </main>
      <Footer />
    </div>
  )
}
