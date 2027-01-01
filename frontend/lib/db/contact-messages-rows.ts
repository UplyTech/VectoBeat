/** Messages to us in the form of the website. */
import { Prisma, type ContactMessage, type ContactMessageThread } from "@prisma/client"

export interface SerializedContactMessage {
  id: string
  name: string
  email: string
  company: string | null
  topic: string | null
  priority: string
  subject: string | null
  message: string
  status: string
  response: string | null
  respondedBy: string | null
  respondedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface SerializedTicket extends SerializedContactMessage {
  messages: SerializedContactMessageThread[]
}

export const mapContactMessage = (row: Omit<ContactMessage, "source" | "assignedTo" | "assignedName" | "discordId" | "guildId" | "guildName" | "botState">): SerializedContactMessage => ({
  id: row.id,
  name: row.name,
  email: row.email,
  company: row.company,
  topic: row.topic,
  priority: row.priority,
  subject: row.subject,
  message: row.message,
  status: row.status,
  response: row.response,
  respondedBy: row.respondedBy,
  respondedAt: row.respondedAt ? row.respondedAt.toISOString() : null,
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
})

export const buildContactCategoryWhere = (
  scope?: "contact" | "ticket",
): Prisma.ContactMessageWhereInput | undefined => {
  const partnerPredicate: Prisma.ContactMessageWhereInput = {
    OR: [
      { topic: { contains: "partner" } },
      { subject: { contains: "partner" } },
      { status: { in: ["waiting", "accepted", "declined"] } },
    ],
  }

  if (!scope) return undefined
  if (scope === "ticket") {
    return {
      OR: [
        { conversation: { some: {} } },
        { topic: { contains: "Ticket" } },
        { topic: { contains: "ticket" } },
        { subject: { contains: "Ticket" } },
        { subject: { contains: "ticket" } },
        partnerPredicate,
      ],
    }
  }
  return {
    AND: [
      { conversation: { none: {} } },
      {
        NOT: {
          OR: [
            { subject: { contains: "Ticket" } },
            { subject: { contains: "ticket" } },
            partnerPredicate,
          ],
        },
      },
    ],
  }
}

export interface SerializedContactMessageThread {
  id: string
  ticketId: string
  authorId: string | null
  authorName: string | null
  role: string
  body: string
  attachments: Prisma.JsonValue | null
  createdAt: string
}

export const mapContactMessageThread = (row: ContactMessageThread): SerializedContactMessageThread => ({
  id: row.id,
  ticketId: row.ticketId,
  authorId: row.authorId,
  authorName: row.authorName,
  role: row.role,
  body: row.body,
  attachments: row.attachments,
  createdAt: row.createdAt.toISOString(),
})
