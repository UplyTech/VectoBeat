import fs from "fs"
import path from "path"
import { apiClient } from "./api-client"
import { setting } from "./settings"
import { logError } from "./utils/error-handling"
import { parseReleaseBody, classifyReleaseType, type ChangelogEntry, type GitHubRelease } from "./changelog/reading"

export type { ChangelogEntry } from "./changelog/reading"

const repository = () => setting("GITHUB_CHANGELOG_REPO") || "UplyTech/VectoBeat"

export const fetchChangelog = async (): Promise<ChangelogEntry[]> => {
  try {
    const token = setting("GITHUB_TOKEN")
    const releases = await apiClient<GitHubRelease[]>(`https://api.github.com/repos/${repository()}/releases?per_page=20`, {
      headers: {
        Accept: "application/vnd.github+json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      next: {
        revalidate: 60 * 30,
      },
    })
    const parsed = releases
      .filter((release) => !release.draft)
      .map((release) => {
        const { highlights, changes } = parseReleaseBody(release.body)
        return {
          id: release.id,
          version: release.tag_name,
          title: release.name || release.tag_name,
          publishedAt: release.published_at,
          type: classifyReleaseType(release.tag_name),
          url: release.html_url,
          body: release.body ?? "",
          highlights,
          changes,
        }
      })

    if (parsed.length) {
      return parsed
    }
  } catch (error) {
    logError("Failed to fetch GitHub changelog, falling back to local file", error)
  }

  return readLocalChangelog()
}

const readLocalChangelog = (): ChangelogEntry[] => {
  try {
    const filePath = path.join(process.cwd(), "CHANGELOG.md")
    if (!fs.existsSync(filePath)) {
      logError("Local CHANGELOG.md not found", null)
      return []
    }
    const content = fs.readFileSync(filePath, "utf8")
    const headerRegex = /^## \[(.+?)\] - ([^\n]+)$/gm
    const entries: ChangelogEntry[] = []
    let match: RegExpExecArray | null
    const positions: Array<{ version: string; date: string; start: number; end: number }> = []

    while ((match = headerRegex.exec(content)) !== null) {
      const version = match[1]
      const date = match[2]
      const start = headerRegex.lastIndex
      positions.push({ version, date, start, end: content.length })
      if (positions.length > 1) {
        positions[positions.length - 2].end = match.index
      }
    }

    positions.forEach((pos, index) => {
      const body = content.slice(pos.start, pos.end).trim()
      const { highlights, changes } = parseReleaseBody(body)
      const sanitizedVersion = pos.version.trim()
      const publishedAt = new Date(pos.date).toString() === "Invalid Date" ? null : pos.date
      entries.push({
        id: index + 1,
        version: sanitizedVersion,
        title: sanitizedVersion,
        publishedAt,
        type: classifyReleaseType(sanitizedVersion),
        url: `https://github.com/${repository()}/releases/tag/${sanitizedVersion}`,
        body,
        highlights,
        changes,
      })
    })

    return entries
  } catch (error) {
    logError("Failed to read local changelog", error)
    return []
  }
}
