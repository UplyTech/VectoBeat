import { getPool, createContactMessage } from "./db"

export const REVIEW_TOPIC = "review"
/** Set by an admin in the Contacts tab. Nothing is shown before that. */
export const REVIEW_PUBLISHED = "published"

export type Review = { id: string; name: string; server: string | null; rating: number; message: string; createdAt: string }

const clampRating = (value: unknown) => Math.min(5, Math.max(1, Math.round(Number(value)) || 0))

/** Reviews real people sent in and an admin released, newest first. */
export const listPublishedReviews = async (limit = 60): Promise<Review[]> => {
  try {
    const db = getPool()
    if (!db) return []
    const rows = await db.contactMessage.findMany({
      where: { topic: REVIEW_TOPIC, status: REVIEW_PUBLISHED },
      orderBy: { createdAt: "desc" },
      take: limit,
    })
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      server: row.company,
      rating: clampRating(row.subject),
      message: row.message,
      createdAt: row.createdAt.toISOString(),
    }))
  } catch (error) {
    console.error("[VectoBeat] Failed to load reviews:", error)
    return []
  }
}

export type ReviewInput = { name: string; email: string; server: string; rating: number; message: string }

export const parseReview = (body: unknown): ReviewInput | null => {
  if (!body || typeof body !== "object") return null
  const { name, email, server, rating, message, consent } = body as Record<string, unknown>
  const clean = (value: unknown, limit: number) => (typeof value === "string" ? value.trim().slice(0, limit) : "")
  const stars = Number(rating)
  const input = { name: clean(name, 60), email: clean(email, 190), server: clean(server, 80), rating: stars, message: clean(message, 600) }
  const valid = input.name && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(input.email) && input.message.length >= 20 && Number.isInteger(stars) && stars >= 1 && stars <= 5 && consent === true
  return valid ? input : null
}

/** Stored as a contact message, so it lands in the admin area like every other request. */
export const saveReview = (input: ReviewInput) =>
  createContactMessage({
    name: input.name,
    email: input.email,
    company: input.server || null,
    topic: REVIEW_TOPIC,
    priority: "low",
    subject: String(input.rating),
    message: input.message,
    status: "open",
  })
