/** Reads the text of a release. */

export interface GitHubRelease {
  id: number
  tag_name: string
  name: string | null
  published_at: string | null
  body: string | null
  prerelease: boolean
  draft: boolean
  html_url: string
}

export type ChangelogEntry = {
  id: number
  version: string
  title: string
  publishedAt: string | null
  type: "major" | "minor" | "patch"
  url: string
  body: string
  highlights: string[]
  changes: Array<{ type: "feature" | "improvement" | "bugfix"; text: string }>
}

export const classifyReleaseType = (tag: string): "major" | "minor" | "patch" => {
  const normalized = tag.replace(/^v/i, "").split("-")[0]
  const [majorRaw = "0", minorRaw = "0", patchRaw = "0"] = normalized.split(".")
  const major = Number.parseInt(majorRaw, 10)
  const minor = Number.parseInt(minorRaw, 10)
  const patch = Number.parseInt(patchRaw, 10)
  if (Number.isFinite(major) && major > 0 && minor === 0 && patch === 0) {
    return "major"
  }
  if (Number.isFinite(minor) && minor > 0 && (!Number.isFinite(patch) || patch === 0)) {
    return "minor"
  }
  return "patch"
}

const classifyChangeType = (text: string): "feature" | "improvement" | "bugfix" => {
  const lower = text.toLowerCase()
  if (lower.includes("fix") || lower.includes("bug")) return "bugfix"
  if (lower.includes("improv") || lower.includes("update") || lower.includes("upgrade")) return "improvement"
  return "feature"
}

export const parseReleaseBody = (body: string | null) => {
  const lines = body?.split(/\r?\n/).map((line) => line.trim()).filter(Boolean) ?? []
  const highlights: string[] = []
  const changeLines: string[] = []
  let inHighlightSection = false

  lines.forEach((line) => {
    const headingMatch = line.match(/^#{1,6}\s*(.*)/)
    if (headingMatch) {
      inHighlightSection = headingMatch[1].toLowerCase().includes("highlight")
      return
    }

    if (/^highlights:?$/i.test(line)) {
      inHighlightSection = true
      return
    }

    const bulletMatch = line.match(/^[-*+]\s+(.*)/)
    if (bulletMatch) {
      const content = bulletMatch[1].trim()
      if (content) {
        if (inHighlightSection) {
          highlights.push(content)
        } else {
          changeLines.push(content)
        }
      }
      return
    }

    if (inHighlightSection && line) {
      highlights.push(line)
      return
    }

    if (!highlights.length) {
      const sanitized = line.replace(/^#{1,6}\s*/, "")
      if (sanitized) {
        highlights.push(sanitized)
      }
    }
  })

  if (!highlights.length && lines.length) {
    const fallback = lines[0].replace(/^#{1,6}\s*/, "")
    if (fallback) {
      highlights.push(fallback)
    }
  }

  return {
    highlights,
    changes: changeLines.map((text) => ({
      type: classifyChangeType(text),
      text,
    })),
  }
}
