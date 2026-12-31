import { logError } from "./utils/error-handling"

export const SHORTEST_KEY = 32

/**
 * The main keys that are too short to resist being guessed. Only the names, never a value. Said at the start
 * and not enforced: a server that is already running with such a key needs it to read its data and must be
 * able to start, so that the key can be changed (docs/settings.md). scripts/validate_env.py refuses it.
 */
export const shortKeys = (env: Record<string, string | undefined> = process.env) =>
  ["DATA_ENCRYPTION_KEY", "TWO_FACTOR_ENCRYPTION_KEY"].filter((name) => env[name] && env[name]!.trim().length < SHORTEST_KEY)

export const reportShortKeys = () => {
  const names = shortKeys()
  if (names.length) logError(`[VectoBeat] ${names.join(" and ")} should have at least ${SHORTEST_KEY} characters, e.g. from: openssl rand -hex 32. How to change it: docs/settings.md`, null)
}
