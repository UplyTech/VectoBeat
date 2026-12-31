import { changed, remembered } from "./site-cache"
import { clean, community, CommunityError, orEmpty, type Db } from "./community/core"
import { settingsEnv } from "./settings"

export type Review = { id: string; name: string; server: string | null; rating: number; message: string; usesBot: boolean; createdAt: string }
type Row = { id: string; name: string; server: string | null; rating: number; message: string; usesBot: boolean; status: string; refusal: string | null; createdAt: Date }

const show = (row: Row): Review => ({ id: row.id, name: row.name, server: row.server, rating: row.rating, message: row.message, usesBot: row.usesBot, createdAt: row.createdAt.toISOString() })

const published = remembered("reviews", "published", async (): Promise<Review[]> => (await community().review.findMany({ where: { status: "published" }, orderBy: { publishedAt: "desc" }, take: 60 })).map(show))

/** Reviews of signed-in people that somebody of the team has read, newest first. Bad ones stand here just the same. */
export const listPublishedReviews = async (limit = 60): Promise<Review[]> => (await orEmpty(published(), [])).slice(0, limit)

export const ownReview = async (discordId: string, db: Db = community()) => {
  const row: Row | null = await db.review.findUnique({ where: { discordId } })
  return row && { ...show(row), status: row.status as "waiting" | "published" | "refused", refusal: row.refusal }
}

export type ReviewInput = { name: string; server: string; rating: number; message: string }

export const parseReview = (body: unknown): ReviewInput | null => {
  const { name, server, rating, message, consent } = (body && typeof body === "object" ? body : {}) as Record<string, unknown>
  const input = { name: clean(name, 60), server: clean(server, 80), rating: Number(rating), message: clean(message, 1200) }
  const valid = input.name && input.message.length >= 20 && Number.isInteger(input.rating) && input.rating >= 1 && input.rating <= 5 && consent === true
  return valid ? input : null
}

/** One review per person. A changed one is read again before it appears. */
export const saveReview = async (discordId: string, input: ReviewInput, usesBot: boolean, db: Db = community()) => {
  const data = { ...input, server: input.server || null, usesBot, status: "waiting", refusal: null, publishedAt: null }
  await db.review.upsert({ where: { discordId }, update: data, create: { discordId, ...data } })
  changed("reviews")
}

export const deleteReview = async (discordId: string, db: Db = community()) => {
  await db.review.deleteMany({ where: { discordId } })
  changed("reviews")
}

export const waitingReviews = async (db: Db = community()): Promise<Review[]> => (await db.review.findMany({ where: { status: "waiting" }, orderBy: { createdAt: "asc" }, take: 100 })).map(show)

/** A refusal needs a reason, and "too few stars" is not one. The person reads it on the review page. */
export const settleReview = async (id: unknown, publish: boolean, reason: unknown, db: Db = community()) => {
  const refusal = clean(reason, 300)
  if (!publish && refusal.length < 5) throw new CommunityError("reason_needed")
  const { count } = await db.review.updateMany({ where: { id: clean(id, 64) }, data: publish ? { status: "published", publishedAt: new Date(), refusal: null } : { status: "refused", refusal } })
  if (!count) throw new CommunityError("review_missing", 404)
  changed("reviews")
}

/** Only a page at that very service: a wrong address would lend its name to somebody else. */
const address = (value: string | undefined, host: string) => {
  try {
    const url = new URL(value ?? "")
    return url.protocol === "https:" && (url.hostname === host || url.hostname.endsWith(`.${host}`)) && url.pathname !== "/" ? url.toString() : null
  } catch {
    return null
  }
}

/** Other places for reviews. They only appear once their address is set. */
export const reviewPlaces = (env: Record<string, string | undefined> = settingsEnv()) =>
  [
    { name: "Trustpilot", url: address(env.TRUSTPILOT_URL, "trustpilot.com") },
    { name: "top.gg", url: address(env.TOPGG_URL, "top.gg") },
  ].filter((place): place is { name: string; url: string } => Boolean(place.url))

/** What Gridinsoft says about our domain. Only a link: nothing of it is loaded into our page. */
export const domainCheck = (env: Record<string, string | undefined> = settingsEnv()) => address(env.GRIDINSOFT_URL, "gridinsoft.com")
