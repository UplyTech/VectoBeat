/** The conversation below a message. */
import { logError as logDbError } from "../utils/error-handling"
import { mapContactMessage, mapContactMessageThread, type SerializedTicket } from "./contact-messages-rows"
import { getPool } from "./shared"

export const getContactMessageThread = async (id: string): Promise<SerializedTicket | null> => {
  try {
    const db = getPool()
    if (!db) return null

    const ticket = await db.contactMessage.findUnique({
      where: { id },
      include: { conversation: { orderBy: { createdAt: "asc" } } },
    })

    if (!ticket) return null

    return {
      ...mapContactMessage({
        id: ticket.id,
        name: ticket.name,
        email: ticket.email,
        company: ticket.company,
        topic: ticket.topic,
        priority: ticket.priority,
        subject: ticket.subject,
        message: ticket.message,
        status: ticket.status,
        response: ticket.response,
        respondedBy: ticket.respondedBy,
        respondedAt: ticket.respondedAt,
        createdAt: ticket.createdAt,
        updatedAt: ticket.updatedAt,
      }),
      messages: ticket.conversation.map((row) =>
        mapContactMessageThread({
          id: row.id,
          ticketId: row.ticketId,
          authorId: row.authorId,
          authorName: row.authorName,
          role: row.role,
          body: row.body,
          attachments: row.attachments,
          createdAt: row.createdAt,
        }),
      ),
    }
  } catch (error) {
    logDbError("[VectoBeat] Failed to load contact message thread:", error)
    return null
  }
}

export const appendContactMessageThread = async ({
  ticketId,
  authorId,
  authorName,
  role,
  body,
  attachments,
}: {
  ticketId: string
  authorId?: string | null
  authorName?: string | null
  role: string
  body: string
  attachments?: any | null
}) => {
  try {
    const db = getPool()
    if (!db) return null

    const clampText = (value: string, limit: number) => {
      const text = value || ""
      return text.length > limit ? text.slice(0, limit) : text
    }
    const MAX_BODY_LENGTH = 10_000

    const created = await db.contactMessageThread.create({
      data: {
        ticketId,
        authorId: authorId || null,
        authorName: authorName || null,
        role,
        body: clampText(body, MAX_BODY_LENGTH),
        attachments: attachments ?? null,
      },
    })

    await db.contactMessage.update({
      where: { id: ticketId },
      data: { updatedAt: new Date() },
    })

    return mapContactMessageThread({
      id: created.id,
      ticketId: created.ticketId,
      authorId: created.authorId,
      authorName: created.authorName,
      role: created.role,
      body: created.body,
      attachments: created.attachments,
      createdAt: created.createdAt,
    })
  } catch (error) {
    logDbError("[VectoBeat] Failed to append ticket message:", error)
    return null
  }
}
