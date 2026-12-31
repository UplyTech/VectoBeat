import { type NextRequest, NextResponse } from "next/server"
import {
  createNewsletterCampaign,
  listNewsletterCampaigns,
  getUserContact,
} from "@/lib/db"
import { recipientLanguage } from "@/lib/email-language"
import { sendNewsletterEmail } from "@/lib/email-notifications"
import { listConfirmedNewsletterSubscribers } from "@/lib/newsletter"
import { isMailTopic } from "@/lib/mail-consent"
import { requireTeam } from "@/lib/route-guards"
import { setting } from "@/lib/settings"
import { auditTeam } from "@/lib/team/audit"

// Only confirmed addresses (double opt-in); the tokens stay on the server.
const listSubscribersForPanel = async () =>
  (await listConfirmedNewsletterSubscribers()).map(({ email, name }) => ({ email, name }))

export async function GET(request: NextRequest) {
  const discordId = request.nextUrl.searchParams.get("discordId")
  if (!discordId) {
    return NextResponse.json({ error: "discordId is required" }, { status: 400 })
  }

  const guard = await requireTeam(request, "newsletter", "see", discordId)
  if (!guard.ok) return guard.response

  const includeSubscribers = request.nextUrl.searchParams.get("includeSubscribers") === "true"
  const [campaigns, subscribers] = await Promise.all([
    listNewsletterCampaigns(),
    includeSubscribers ? listSubscribersForPanel() : Promise.resolve([]),
  ])

  return NextResponse.json(includeSubscribers ? { campaigns, subscribers } : { campaigns })
}

export async function POST(request: NextRequest) {
  try {
    const { discordId, subject, body, topic: wanted } = await request.json()
    const topic = isMailTopic(wanted) ? wanted : "releaseNotes"
    if (!discordId || !subject || !body) {
      return NextResponse.json({ error: "discordId, subject and body are required" }, { status: 400 })
    }

    const safeSubject = String(subject).trim().slice(0, 200)
    const safeBody = String(body).slice(0, 10000)

    const guard = await requireTeam(request, "newsletter", "change", discordId)
    if (!guard.ok) return guard.response
    await auditTeam(guard, "newsletter", "send_newsletter", null, { topic })

    const subscribers = await listConfirmedNewsletterSubscribers()
    const contact = discordId ? await getUserContact(discordId) : null
    const sampleTargets = new Set<string>()
    if (contact?.email) {
      sampleTargets.add(contact.email)
    }
    const [sample, sender] = [setting("NEWSLETTER_SAMPLE_EMAIL"), setting("SMTP_FROM")]
    if (sample) {
      sampleTargets.add(sample)
    }
    if (!sampleTargets.size && sender) {
      sampleTargets.add(sender)
    }

    const sampleResults: Array<{ email: string; delivered: boolean }> = []
    for (const email of sampleTargets) {
      const result = await sendNewsletterEmail({ to: email, subject: safeSubject, markdown: safeBody, sample: true, language: await recipientLanguage({ email }) })
      sampleResults.push({ email, delivered: result.delivered })
    }

    let delivered = 0
    for (const subscriber of subscribers) {
      const result = await sendNewsletterEmail({
        to: subscriber.email,
        subject: safeSubject,
        markdown: safeBody,
        unsubscribeToken: subscriber.unsubscribeToken,
        askedAt: subscriber.confirmedAt,
        topic,
        language: await recipientLanguage({ email: subscriber.email }),
      })
      if (result.delivered) {
        delivered++
      }
    }

    const campaign = await createNewsletterCampaign({
      subject: safeSubject,
      body: safeBody,
      sentBy: discordId,
      recipientCountOverride: subscribers.length,
    })
    if (!campaign) {
      return NextResponse.json({ error: "Failed to record campaign" }, { status: 500 })
    }

    return NextResponse.json({
      campaign,
      stats: {
        targeted: subscribers.length,
        delivered,
        samples: sampleResults,
      },
    })
  } catch (error) {
    console.error("[VectoBeat] Newsletter campaign error:", error)
    return NextResponse.json({ error: "Unable to create newsletter campaign" }, { status: 500 })
  }
}
