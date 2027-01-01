/** May this website run in public? Without network and without clock, so that every case can be tested. */
import { ApiError, type LicenseState } from "@uplytech/license-client"

/** The licence was valid and only the last check is missing. An outage of UplyTech stops nobody who has a licence. */
const KEEPS_RUNNING: readonly LicenseState[] = ["ACTIVE", "LOCKED_OFFLINE", "LOCKED_CLOCK"]

export type Worry = "not_checked" | "never_checked" | "locked" | null
/** `public` is false in local mode. `worry` is what the owner should know. */
export type Standing = { public: boolean; reason: string; worry: Worry }

/** Only an answer of the licence server itself counts, not an error page of something in between. */
export const isRefusal = (error: ApiError) => [400, 401, 403, 404, 409, 410].includes(error.status) && error.code !== "api_error"

export const standing = (state: LicenseState, unreachable = false): Standing => {
  if (KEEPS_RUNNING.includes(state)) return { public: true, reason: "licensed", worry: unreachable || state !== "ACTIVE" ? "not_checked" : null }
  if (state === "NOT_ACTIVATED") return { public: false, reason: unreachable ? "unreachable" : "no_license", worry: unreachable ? "never_checked" : null }
  return { public: false, reason: state.replace("LOCKED_", "").toLowerCase(), worry: "locked" }
}
