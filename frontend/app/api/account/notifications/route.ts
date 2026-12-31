import { type NextRequest, NextResponse } from "next/server"
import { verifyRequestForUser } from "@/lib/auth"
import { getUserContact, getUserNotifications, updateUserNotifications } from "@/lib/db"
import { recipientLanguage } from "@/lib/email-language"
import { notificationSettingsMail } from "@/lib/email-notifications"
import { sendNotificationEmail } from "@/lib/mailer"
import { logError } from "@/lib/utils/error-handling"

type RouteDeps = {
  verifyUser?: typeof verifyRequestForUser
  fetchContact?: typeof getUserContact
  fetchNotifications?: typeof getUserNotifications
  saveNotifications?: typeof updateUserNotifications
  notify?: typeof sendNotificationEmail
}

export const createNotificationHandlers = (deps: RouteDeps = {}) => {
  const verifyUser = deps.verifyUser ?? verifyRequestForUser
  const fetchContact = deps.fetchContact ?? getUserContact
  const fetchNotifications = deps.fetchNotifications ?? getUserNotifications
  const saveNotifications = deps.saveNotifications ?? updateUserNotifications
  const notify = deps.notify ?? sendNotificationEmail

  const getHandler = async (request: NextRequest) => {
    const discordId = request.nextUrl.searchParams.get("discordId")
    if (!discordId) {
      return NextResponse.json({ error: "discordId is required" }, { status: 400 })
    }

    const auth = await verifyUser(request, discordId)
    if (!auth.valid) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 })
    }

    const notifications = await fetchNotifications(discordId)
    return NextResponse.json(notifications)
  }

  const putHandler = async (request: NextRequest) => {
    try {
      const { discordId, ...updates } = await request.json()
      if (!discordId) {
        return NextResponse.json({ error: "discordId is required" }, { status: 400 })
      }

      const auth = await verifyUser(request, discordId)
      if (!auth.valid) {
        return NextResponse.json({ error: "unauthorized" }, { status: 401 })
      }

      const allowedKeys = [
        "maintenanceAlerts",
        "downtimeAlerts",
        "releaseNotes",
        "securityNotifications",
        "betaProgram",
        "communityEvents",
      ]
      const sanitized: Record<string, any> = {}
      for (const key of allowedKeys) {
        if (key in updates) {
          sanitized[key] = updates[key]
        }
      }

      const notifications = await saveNotifications(discordId, sanitized)

      const contact = await fetchContact(discordId)
      if (contact?.email) {
        const language = await recipientLanguage({ discordId, request })
        void notify(notificationSettingsMail({ to: contact.email, notifications: { ...notifications }, language }))
      }

      return NextResponse.json(notifications)
    } catch (error) {
      logError("Failed to update notifications", error)
      return NextResponse.json({ error: "Failed to update notifications" }, { status: 500 })
    }
  }

  return { GET: getHandler, PUT: putHandler }
}

const defaultHandlers = createNotificationHandlers()
export const GET = defaultHandlers.GET
export const PUT = defaultHandlers.PUT
