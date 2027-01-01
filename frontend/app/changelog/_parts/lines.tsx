/** Turns the notes of a version into short lines. */
import type React from "react"

export const KINDS = [
  { type: "feature", label: { en: "New", de: "Neu" }, tone: "text-primary" },
  { type: "improvement", label: { en: "Better", de: "Besser" }, tone: "text-[#c9a7ff]" },
  { type: "bugfix", label: { en: "Fixed", de: "Behoben" }, tone: "text-[#ffc48a]" },
] as const

export const isSafeUrl = (url?: string | null) => {
  if (!url) return null
  try {
    const parsed = new URL(url)
    return parsed.protocol === "https:" ? parsed.href : null
  } catch {
    return null
  }
}

export const extractAndLinkCommits = (text: string) => {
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
export const isUpkeep = (text: string) =>
  /^(bump|\[snyk\]|upgrade|update .* (requirement|dependenc)|deps\b|remove .* from|normali[sz]e|rename .* env)/i.test(text) ||
  /\b(traefik|docker|rsync|vercel|code scanning|workflows?|ci|lint|contract tests?|concurrency tests?|simulations|dependency)\b/i.test(text)

export const toLines = (changes: Array<{ type: string; text: string }>) => {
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
