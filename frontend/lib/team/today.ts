import { openCases } from "@/lib/community/moderation"
import { paymentsEnabled } from "@/lib/payments"
import { waitingReviews } from "@/lib/reviews"
import { logError } from "@/lib/utils/error-handling"
import { TeamError } from "./errors"
import { countWaitingPulls } from "./github"
import { may, type TeamArea } from "./roles"
import { countNewErrors } from "./sentry"
import { countWaiting, teamDb, type Db } from "./tickets"

export const WAITING = ["tickets", "mails", "errors", "pulls", "posts", "reviews", "translations", "appeals", "alwayson", "payments"] as const
export type WaitingKind = (typeof WAITING)[number]
type Source = { area: TeamArea; count: (_db: Db) => Promise<number> }

/** Where to look for each kind of work, most pressing first. */
const SOURCES: Partial<Record<WaitingKind, Source>> = {
  tickets: { area: "tickets", count: countWaiting },
  mails: { area: "mail", count: (db) => db.supportMail.count({ where: { direction: "in", status: "new", automatic: false } }) },
  errors: { area: "errors", count: () => countNewErrors() },
  pulls: { area: "github", count: () => countWaitingPulls() },
  posts: { area: "forum", count: async (db) => (await openCases(db)).length },
  reviews: { area: "forum", count: async (db) => (await waitingReviews(db)).length },
  translations: { area: "translations", count: async (db) => (await db.translationSuggestion.count({ where: { status: "waiting" } })) + (await db.translator.count({ where: { state: "waiting" } })) },
  appeals: { area: "appeals", count: (db) => db.banAppeal.count({ where: { status: "pending" } }) },
  alwayson: { area: "people", count: (db) => (paymentsEnabled() ? Promise.resolve(0) : db.alwaysOnRequest.count({ where: { state: "waiting" } })) },
  payments: { area: "plans", count: (db) => db.subscription.count({ where: { status: { in: ["past_due", "unpaid"] } } }) },
}

export type Today = { waiting: Array<{ kind: WaitingKind; count: number }>; unknown: WaitingKind[] }

/** What waits for somebody with this role. A source that does not answer is named, not hidden: "nothing to do" would be a guess. */
export const readToday = async (role: unknown, { db = teamDb(), sources = SOURCES }: { db?: Db; sources?: Partial<Record<WaitingKind, Source>> } = {}): Promise<Today> => {
  const kinds = WAITING.filter((kind) => sources[kind] && may(role, sources[kind].area))
  const answers = await Promise.all(
    kinds.map(async (kind) => {
      try {
        return { kind, count: await sources[kind]!.count(db) }
      } catch (error) {
        // An area that is not set up has nothing to report.
        if (error instanceof TeamError && error.code === "not_set_up") return { kind, count: 0 }
        logError(`[VectoBeat] Today: ${kind} could not be counted:`, error)
        return { kind, count: null }
      }
    }),
  )
  return {
    waiting: answers.flatMap(({ kind, count }) => (count ? [{ kind, count }] : [])),
    unknown: answers.flatMap(({ kind, count }) => (count === null ? [kind] : [])),
  }
}
