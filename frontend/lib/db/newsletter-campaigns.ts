/** Newsletters that were sent. */
import { logError as logDbError, logError } from "../utils/error-handling"
import { getPool } from "./shared"

interface NewsletterCampaignRecord {
  id: string
  subject: string
  body: string
  sentBy: string | null
  sentAt: Date | null
  recipientCount: number | null
}

const mapCampaign = (row: NewsletterCampaignRecord) => ({
  id: row.id,
  subject: row.subject,
  body: row.body,
  sentBy: row.sentBy,
  sentAt: row.sentAt ? row.sentAt.toISOString() : null,
  recipientCount: row.recipientCount ?? 0,
})

export const listNewsletterCampaigns = async () => {
  try {
    const db = getPool()
    if (!db) return []

    const campaigns = await db.newsletterCampaign.findMany({
      orderBy: [
        { sentAt: "desc" },
        { createdAt: "desc" },
      ],
    })

    return campaigns.map((row) =>
      mapCampaign({
        id: row.id,
        subject: row.subject,
        body: row.body,
        sentBy: row.sentBy,
        sentAt: row.sentAt,
        recipientCount: row.recipientCount,
      }),
    )
  } catch (error) {
    logDbError("[VectoBeat] Failed to load newsletter campaigns:", error)
    return []
  }
}

export const createNewsletterCampaign = async ({
  subject,
  body,
  sentBy,
  recipientCountOverride,
}: {
  subject: string
  body: string
  sentBy?: string | null
  recipientCountOverride?: number
}) => {
  try {
    const db = getPool()
    if (!db) return null

    const recipientCount =
      typeof recipientCountOverride === "number" ? recipientCountOverride : await db.newsletterSubscriber.count()

    const result = await db.newsletterCampaign.create({
      data: {
        subject,
        body,
        sentBy: sentBy || null,
        sentAt: new Date(),
        recipientCount,
      },
    })

    logError("[VectoBeat] Newsletter dispatched", {
      subject,
      recipients: recipientCount,
    })

    return mapCampaign({
      id: result.id,
      subject: result.subject,
      body: result.body,
      sentBy: result.sentBy,
      sentAt: result.sentAt,
      recipientCount: result.recipientCount,
    })
  } catch (error) {
    logDbError("[VectoBeat] Failed to create newsletter campaign:", error)
    return null
  }
}
