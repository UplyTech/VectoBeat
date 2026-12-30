/**
 * The hook between logError and Sentry. Pages in the browser load this file too,
 * so it holds nothing but the hook; the rest is in lib/error-sentry.ts.
 */
type Tags = { area?: string; route?: string }
type Reporter = (_error: Error, _tags: Tags) => void

// One place for all bundles of the server, Next.js loads this file more than once.
const store = globalThis as typeof globalThis & { vectobeatReporter?: Reporter | null; vectobeatReports?: { since: number; count: number } }
const PER_MINUTE = 30

export const setReporter = (reporter: Reporter | null) => {
  store.vectobeatReporter = reporter
  store.vectobeatReports = undefined
}

export const reportError = (error: unknown, tags: Tags = {}) => {
  if (!store.vectobeatReporter) return
  const now = Date.now()
  if (!store.vectobeatReports || now - store.vectobeatReports.since > 60_000) store.vectobeatReports = { since: now, count: 0 }
  if (++store.vectobeatReports.count > PER_MINUTE) return
  store.vectobeatReporter(error instanceof Error ? error : new Error(typeof error === "string" ? error : (tags.area ?? "unknown")), tags)
}
