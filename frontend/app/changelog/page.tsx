import { PageHeader } from "@/components/site/page-header"
import { getText } from "@/lib/ui-language-server"
import { REPOSITORY_URL } from "@/lib/site-links"
import Navigation from "@/components/navigation"
import Footer from "@/components/footer"
import Link from "next/link"
import type React from "react"
import { fetchChangelog } from "@/lib/changelog"

export const dynamic = "force-dynamic"
export { generateMetadata } from "./metadata"

const CHANGE_LABEL: Record<string, { en: string; de: string; tone: string }> = {
  feature: { en: "New", de: "Neu", tone: "text-primary" },
  improvement: { en: "Better", de: "Besser", tone: "text-[#b99aff]" },
  bugfix: { en: "Fixed", de: "Behoben", tone: "text-emerald-400" },
}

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
    .replace(/…|\.\.\.(?= |$)/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^./, (letter) => letter.toUpperCase())
const isNoise = (text: string) => /^(remerge|development|version|hotfix version|v?\d)/i.test(text) || /CURRENT_TAG/.test(text) || text.length < 8

const toLines = (changes: Array<{ type: string; text: string }>) => {
  const seen = new Set<string>()
  return changes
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
          intro={text({ en: "Every version, taken straight from GitHub.", de: "Jede Version, direkt von GitHub." })}
          actions={
            <a href={`${REPOSITORY_URL}/releases`} target="_blank" rel="noopener noreferrer" className="btn btn-line">
              {text({ en: "Releases on GitHub", de: "Versionen auf GitHub" })}
            </a>
          }
        />
        <div className="wrap">
          {releases.length === 0 && <p className="text-lg text-foreground/70">{text({ en: "GitHub is not answering right now. Please try again in a few minutes.", de: "GitHub antwortet gerade nicht. Bitte versuch es in ein paar Minuten noch einmal." })}</p>}
          {releases.map((release) => {
            const lines = toLines(release.changes)
            const url = isSafeUrl(release.url)
            return (
              <article key={release.id} className="grid gap-x-12 gap-y-5 mb-5 bg-card p-6 sm:p-9 lg:grid-cols-[240px_minmax(0,1fr)]">
                <div className="lg:sticky lg:top-24 lg:self-start">
                  <h2 className="wrap-break-word text-2xl font-extrabold sm:text-3xl">{release.title}</h2>
                  {release.publishedAt && <p className="mt-2 text-foreground/60">{dateOf(release.publishedAt)}</p>}
                  {url && (
                    <Link href={url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block font-medium text-primary underline underline-offset-4">
                      GitHub
                    </Link>
                  )}
                </div>
                {lines.length > 0 ? (
                  <ul className="space-y-3">
                    {lines.map((change) => {
                      const label = CHANGE_LABEL[change.type]
                      return (
                        <li key={change.text} className="grid gap-x-5 sm:grid-cols-[84px_minmax(0,1fr)]">
                          <span className={`font-semibold ${label?.tone ?? "text-foreground/55"}`}>{label ? text(label) : text({ en: "Other", de: "Sonstiges" })}</span>
                          <span className="min-w-0 break-words text-lg text-foreground/80">{extractAndLinkCommits(change.text)}</span>
                        </li>
                      )
                    })}
                  </ul>
                ) : (
                  <p className="text-lg text-foreground/60">{text({ en: "Maintenance without separate notes.", de: "Wartung ohne eigene Notizen." })}</p>
                )}
              </article>
            )
          })}
        </div>
      </main>
      <Footer />
    </div>
  )
}
