/** Messages to us: write, find and change. */
import { logError as logDbError } from "../utils/error-handling"
import { tellUplytech } from "../uplytech/events"
import { getPool } from "./shared"
import { mapContactMessage } from "./contact-messages-rows"

export const createContactMessage = async ({
  name,
  email,
  company,
  topic,
  priority,
  subject,
  message,
  status,
  source,
}: {
  name: string
  email: string
  company?: string | null
  topic?: string | null
  priority?: string | null
  subject?: string | null
  message: string
  status?: string | null
  /** The way in, see TICKET_SOURCES in lib/team/tickets.ts. */
  source?: "desk" | "form"
}) => {
  try {
    const db = getPool()
    if (!db) return null

    const clampText = (value: string, limit: number) => {
      const text = value || ""
      return text.length > limit ? text.slice(0, limit) : text
    }
    const MAX_MESSAGE_LENGTH = 10_000
    const MAX_SUBJECT_LENGTH = 190

    const result = await db.contactMessage.create({
      data: {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        company: company?.trim() || null,
        topic: topic?.trim() || null,
        priority: priority?.trim() || "normal",
        subject: clampText(subject || "", MAX_SUBJECT_LENGTH) || null,
        message: clampText(message, MAX_MESSAGE_LENGTH),
        status: status?.trim() || "open",
        source: source ?? null,
      },
    })
    await tellUplytech("ticket.created", { ticket_id: result.id, source: source ?? "form", priority: result.priority })

    return mapContactMessage({
      id: result.id,
      name: result.name,
      email: result.email,
      company: result.company,
      topic: result.topic,
      priority: result.priority,
      subject: result.subject,
      message: result.message,
      status: result.status,
      response: result.response,
      respondedBy: result.respondedBy,
      respondedAt: result.respondedAt,
      createdAt: result.createdAt,
      updatedAt: result.updatedAt,
    })
  } catch (error) {
    logDbError("[VectoBeat] Failed to create contact message:", error)
    return null
  }
}

export const getContactMessageById = async (id: string) => {
  try {
    const db = getPool()
    if (!db) return null

    const record = await db.contactMessage.findUnique({
      where: { id },
    })

    if (!record) return null

    return mapContactMessage({
      id: record.id,
      name: record.name,
      email: record.email,
      company: record.company,
      topic: record.topic,
      priority: record.priority,
      subject: record.subject,
      message: record.message,
      status: record.status,
      response: record.response,
      respondedBy: record.respondedBy,
      respondedAt: record.respondedAt,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    })
  } catch (error) {
    logDbError("[VectoBeat] Failed to load contact message:", error)
    return null
  }
}

export const updateContactMessage = async (
  id: string,
  updates: { status?: string; response?: string; respondedBy?: string | null; priority?: string },
) => {
  try {
    const db = getPool()
    if (!db) return null

    const result = await db.contactMessage.update({
      where: { id },
      data: {
        status: updates.status ?? undefined,
        response: updates.response ?? undefined,
        respondedBy: updates.respondedBy ?? undefined,
        respondedAt: updates.response ? new Date() : undefined,
        priority: updates.priority ?? undefined,
      },
    })

    return mapContactMessage({
      id: result.id,
      name: result.name,
      email: result.email,
      company: result.company,
      topic: result.topic,
      priority: result.priority,
      subject: result.subject,
      message: result.message,
      status: result.status,
      response: result.response,
      respondedBy: result.respondedBy,
      respondedAt: result.respondedAt,
      createdAt: result.createdAt,
      updatedAt: result.updatedAt,
    })
  } catch (error) {
    logDbError("[VectoBeat] Failed to update contact message:", error)
    return null
  }
}
