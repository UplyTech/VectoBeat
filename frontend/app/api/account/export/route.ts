import { type NextRequest, NextResponse } from "next/server"
import { PDFDocument } from "pdf-lib"
import path from "path"
import { getFullUserData, getStoredUserProfile, getPool } from "@/lib/db"
import { verifyRequestForUser } from "@/lib/auth"
import { requestLanguage } from "@/lib/email-language"
import { pick, type Words } from "@/lib/i18n/translate"
import { PdfGenerator, formatPdfDate } from "@/lib/pdf-generator"
import { logError } from "@/lib/utils/error-handling"
import { buildJsonExport } from "@/lib/account-export-json"
import { exportRecords } from "@/lib/account-records"
import { readMusicStats, readPersonalAuto } from "@/lib/personal-stats"
import { exportConnections } from "@/lib/connections/own-data"
import { community, orEmpty } from "@/lib/community/core"
import { exportCommunity } from "@/lib/community/own-data"

// Every export is logged (privacy policy: entry deleted after 30 days, lib/retention.ts).
const logExportRequest = async (discordId: string) => {
  const db = getPool()
  if (!db) return
  try {
    await db.dataExportRequest.create({ data: { discordId, status: "completed" } })
  } catch (err) {
    logError("Failed to log compliance data export request", err)
  }
}

export async function GET(request: NextRequest) {
  const discordId = request.nextUrl.searchParams.get("discordId")
  if (!discordId) {
    return NextResponse.json({ error: "discordId is required" }, { status: 400 })
  }

  const auth = await verifyRequestForUser(request, discordId)
  if (!auth.valid) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const [userData, storedProfile, music, communityData, connections, voice] = await Promise.all([
    getFullUserData(discordId),
    getStoredUserProfile(discordId),
    readMusicStats(discordId),
    orEmpty((async () => exportCommunity(discordId, community()))(), null),
    orEmpty((async () => exportConnections(discordId, community()))(), null),
    readPersonalAuto(discordId),
  ])

  if (!userData) {
    return NextResponse.json({ error: "Failed to fetch user data" }, { status: 500 })
  }

  const records = await orEmpty((async () => exportRecords(discordId, [userData.contact?.email, storedProfile?.email], community()))(), null)

  // Machine-readable copy for data portability (Art. 20 GDPR, review M3).
  if (request.nextUrl.searchParams.get("format") === "json") {
    await logExportRequest(discordId)
    const body = JSON.stringify({ ...buildJsonExport(discordId, userData as Record<string, unknown>, storedProfile), musicStatistics: music ?? "The bot could not be reached. Please export again later.", community: communityData ?? "The database could not be reached. Please export again later.", otherRecords: records ?? "The database could not be reached. Please export again later.", connections: connections ?? "The database could not be reached. Please export again later.", voiceChannel: voice ? { greeting: voice.greeting, reactToGames: voice.games } : "The bot could not be reached. Please export again later." }, null, 2)
    return new NextResponse(body, {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="vectobeat-data-${discordId}.json"`,
        "Cache-Control": "no-store",
      },
    })
  }

  // --- Generate PDF ---
  const language = requestLanguage(request)
  const say = (en: string, de: string) => pick({ en, de } satisfies Words, language)
  const formatDate = (date: Date | string | null | undefined) => formatPdfDate(date, language)
  const yesNo = (value: unknown) => (value ? say("Yes", "Ja") : say("No", "Nein"))
  const onOff = (value: unknown) => (value ? say("On", "An") : say("Off", "Aus"))

  const doc = await PDFDocument.create()

  // Attempt to resolve logo path
  const logoPath = path.join(process.cwd(), "public", "logo.png")

  const gen = new PdfGenerator(doc, logoPath, language)
  await gen.init()

  // 1. User Profile
  gen.drawSectionTitle(say("Profile", "Profil"))
  gen.drawKeyValue("Discord ID", userData.profile?.discordId)
  gen.drawKeyValue(say("Username", "Benutzername"), userData.profile?.username)
  gen.drawKeyValue(say("Display name", "Anzeigename"), userData.profile?.displayName)
  gen.drawKeyValue(say("Role", "Rolle"), userData.role?.role)
  gen.drawKeyValue(say("Joined", "Beigetreten"), formatDate(userData.profile?.lastSeen)) // Using lastSeen as proxy if createdAt missing
  gen.drawKeyValue(say("Last seen", "Zuletzt gesehen"), formatDate(userData.profile?.lastSeen))
  gen.drawKeyValue(say("Avatar URL", "Profilbild (URL)"), userData.profile?.avatarUrl ?? storedProfile?.avatarUrl ?? "-")
  gen.drawKeyValue(say("Servers", "Server"), userData.profile?.guildCount?.toString() ?? "0")
  gen.drawKeyValue(say("Welcome mail sent", "Willkommensmail"), userData.profile?.welcomeSentAt ? formatDate(userData.profile.welcomeSentAt) : say("No", "Nein"))

  // 1b. Discord Guilds
  if (storedProfile?.guilds && storedProfile.guilds.length > 0) {
    gen.drawSectionTitle(say("Discord servers (saved copy)", "Discord-Server (gespeicherte Kopie)"))
    const rows = storedProfile.guilds.map(g => [
      g.name.substring(0, 30) + (g.name.length > 30 ? "..." : ""),
      g.id,
      g.isAdmin ? "Admin" : say("Member", "Mitglied"),
      yesNo(g.hasBot)
    ])
    gen.drawTable(["Name", "ID", say("Role", "Rolle"), say("Bot present", "Bot da")], rows, [175, 150, 90, 80])
  }

  // 2. Contact Information
  gen.drawSectionTitle(say("Contact details", "Kontaktdaten"))

  const email = storedProfile?.email ?? userData.contact?.email ?? "-"
  const phone = storedProfile?.phone ?? userData.contact?.phone ?? "-"

  const stripeId = userData.contact?.stripeCustomerId ??
    userData.subscriptions?.find((s: any) => s.stripeCustomerId)?.stripeCustomerId ??
    "-"



  gen.drawKeyValue(say("Email", "E-Mail"), email)
  gen.drawKeyValue(say("Phone", "Telefon"), phone)
  gen.drawKeyValue(say("Stripe customer ID", "Stripe-Kundennummer"), stripeId)

  // 2b. Address (from Preferences)
  if (userData.preferences && (userData.preferences.addressStreet || userData.preferences.addressCountry)) {
    gen.drawSectionTitle(say("Address", "Adresse"))
    const street = [userData.preferences.addressStreet, userData.preferences.addressHouseNumber].filter(Boolean).join(" ")
    const city = [userData.preferences.addressPostalCode, userData.preferences.addressCity].filter(Boolean).join(" ")

    gen.drawKeyValue(say("Street", "Straße"), street)
    gen.drawKeyValue(say("City", "Ort"), city)
    gen.drawKeyValue(say("State", "Bundesland"), userData.preferences.addressState)
    gen.drawKeyValue(say("Country", "Land"), userData.preferences.addressCountry)
  }

  // 3. Profile Details
  if (userData.settings) {
    gen.drawSectionTitle(say("Profile settings", "Profileinstellungen"))
    gen.drawKeyValue(say("Handle", "Profiladresse"), userData.settings.handle)
    gen.drawKeyValue(say("Profile name", "Profilname"), userData.settings.profileName)
    gen.drawKeyValue(say("Headline", "Kurzbeschreibung"), userData.settings.headline)
    gen.drawKeyValue(say("Location", "Standort"), userData.settings.location)
    gen.drawKeyValue("Website", userData.settings.website)

    if (userData.settings.bio) {
      gen.checkPageBreak(40)
      gen.drawKeyValue(say("Bio", "Über mich"), userData.settings.bio.substring(0, 100) + (userData.settings.bio.length > 100 ? "..." : ""))
    }
  }

  // 4. Linked Accounts
  if (userData.linkedAccounts.length > 0) {
    gen.drawSectionTitle(say("Linked accounts", "Verknüpfte Konten"))
    const rows = userData.linkedAccounts.map(acc => [
      acc.provider,
      acc.handle,
      formatDate(acc.createdAt)
    ])
    gen.drawTable([say("Provider", "Anbieter"), "Name", say("Linked on", "Verknüpft am")], rows, [100, 250, 140])
  }

  // 5. Subscriptions
  if (userData.subscriptions.length > 0) {
    gen.drawSectionTitle(say("Subscriptions", "Abos"))
    const rows = userData.subscriptions.map(sub => [
      sub.tier,
      sub.status,
      sub.monthlyPrice.toString(),
      formatDate(sub.currentPeriodEnd)
    ])
    gen.drawTable(["Plan", "Status", say("Price", "Preis"), say("Renews or ends on", "Verlängerung oder Ende")], rows, [100, 100, 100, 190])
  }

  // 6. Security & Privacy
  gen.drawSectionTitle(say("Security and privacy", "Sicherheit und Privatsphäre"))
  gen.drawKeyValue(say("Current password", "Aktuelles Passwort"), "********")
  gen.drawKeyValue(say("2FA turned on", "2FA eingeschaltet"), yesNo(userData.security?.twoFactorEnabled))
  gen.drawKeyValue(say("Login alerts", "Anmeldehinweise"), onOff(userData.security?.loginAlerts))
  gen.drawKeyValue(say("Backup codes left", "Übrige Backup-Codes"), userData.security?.backupCodesRemaining?.toString() ?? "0")
  gen.drawKeyValue(say("Password changed", "Passwort geändert"), formatDate(userData.security?.lastPasswordChange))
  gen.drawKeyValue(say("Public profile", "Öffentliches Profil"), yesNo(userData.privacy?.profilePublic))
  gen.drawKeyValue(say("Visible in search", "In Suche sichtbar"), yesNo(userData.privacy?.searchVisibility))
  gen.drawKeyValue(say("Analytics allowed", "Analyse erlaubt"), yesNo(userData.privacy?.analyticsOptIn))

  if (userData.userBackupCodes && userData.userBackupCodes.length > 0) {
    gen.checkPageBreak(40)

    const rows = userData.userBackupCodes.map(code => [
      "****" + code.id.slice(-4), // Mask ID
      formatDate(code.createdAt),
      code.usedAt ? formatDate(code.usedAt) : say("Unused", "Unbenutzt")
    ])
    gen.drawTable([say("Backup code (masked)", "Backup-Code (verdeckt)"), say("Created", "Erstellt"), "Status"], rows, [150, 150, 150])
  }

  // 6b. Password History
  if (userData.passwordHistory && userData.passwordHistory.length > 0) {
    gen.checkPageBreak(40)
    gen.drawSectionTitle(say("Password history", "Frühere Passwörter"))
    const rows = userData.passwordHistory.map((h: any) => [
      formatDate(h.createdAt),
      h.password
    ])
    gen.drawTable([say("Date", "Datum"), say("Password (hash or encrypted)", "Passwort (Hash oder verschlüsselt)")], rows, [150, 300])
  }

  // 6c. Music statistics, kept by the bot
  gen.drawSectionTitle(say("Music statistics", "Musik-Statistik"))
  if (music) {
    gen.drawKeyValue(say("Counted under your name", "Unter deinem Namen gezählt"), yesNo(music.on))
    gen.drawKeyValue(say("Songs added", "Hinzugefügte Lieder"), String(music.songs))
  } else {
    gen.drawKeyValue(say("Status", "Status"), say("The bot could not be reached, please try again later", "Der Bot war nicht erreichbar, bitte versuch es später noch einmal"))
  }

  // 6c2. Greeting, connections and devices
  gen.drawSectionTitle(say("Voice channel and connections", "Sprachkanal und Verbindungen"))
  if (voice) {
    gen.drawKeyValue(say("Greeting song", "Begrüßungslied"), voice.greeting?.title ?? "-")
    gen.drawKeyValue(say("React to games", "Auf Spiele reagieren"), yesNo(voice.games))
  }
  for (const entry of connections?.services ?? []) gen.drawKeyValue(entry.service, `${entry.username ?? "-"} (${formatDate(entry.createdAt)})`)
  for (const account of connections?.uplytech ?? []) gen.drawKeyValue("UplyTech", `${account.name} (${formatDate(account.linkedAt)})`)
  for (const device of connections?.pushDevices ?? []) gen.drawKeyValue(say("Messages on", "Mitteilungen auf"), `${device.label || "-"} (${formatDate(device.createdAt)})`)

  // 6d. Community
  if (communityData) {
    const { decisions, posts, ideas, points, achievements, friends, review } = communityData
    gen.drawSectionTitle("Community")
    gen.drawKeyValue(say("Forum posts", "Beiträge im Forum"), String(posts.length))
    gen.drawKeyValue(say("Ideas", "Ideen"), String(ideas.length))
    gen.drawKeyValue(say("Achievements", "Erfolge"), String(achievements.length))
    gen.drawKeyValue(say("Points", "Punkte"), String(points.reduce((sum: number, row: { amount: number }) => sum + row.amount, 0)))
    gen.drawKeyValue(say("Friends", "Freunde"), String(friends.length))
    gen.drawKeyValue(say("Review", "Bewertung"), review ? `${review.rating}/5` : "-")
    gen.drawKeyValue(say("In the ranking over all servers", "In der Rangliste über alle Server"), yesNo(decisions?.worldRanking))
    gen.drawKeyValue(say("Mail about forum answers", "Mail bei Antworten im Forum"), yesNo(decisions?.mailReplies))
    gen.drawKeyValue(say("Mail about finished ideas", "Mail bei fertigen Ideen"), yesNo(decisions?.mailIdeas))
    gen.drawKeyValue(say("All texts", "Alle Texte"), say("in the JSON file", "in der JSON-Datei"))
  }

  // 7. Preferences
  if (userData.preferences) {
    gen.drawSectionTitle(say("Preferences", "Einstellungen"))
    gen.drawKeyValue(say("Full name", "Vollständiger Name"), userData.preferences.fullName)
    gen.drawKeyValue(say("Date of birth", "Geburtsdatum"), userData.preferences.birthDate)
    gen.drawKeyValue(say("Language", "Sprache"), userData.preferences.preferredLanguage)
    gen.drawKeyValue(say("Email updates", "Neues per E-Mail"), yesNo(userData.preferences.emailUpdates))
    gen.drawKeyValue(say("Product updates", "Produktneuheiten"), yesNo(userData.preferences.productUpdates))
    gen.drawKeyValue(say("Weekly digest", "Wochenübersicht"), yesNo(userData.preferences.weeklyDigest))
    gen.drawKeyValue(say("SMS alerts", "Hinweise per SMS"), yesNo(userData.preferences.smsAlerts))
  }

  // 8. Notification Settings
  if (userData.notifications) {
    gen.drawSectionTitle(say("Notifications", "Benachrichtigungen"))
    gen.drawKeyValue(say("Maintenance alerts", "Wartungshinweise"), onOff(userData.notifications.maintenanceAlerts))
    gen.drawKeyValue(say("Downtime alerts", "Ausfallhinweise"), onOff(userData.notifications.downtimeAlerts))
    gen.drawKeyValue(say("Release notes", "Neuerungen"), onOff(userData.notifications.releaseNotes))
    gen.drawKeyValue(say("Security alerts", "Sicherheitshinweise"), onOff(userData.notifications.securityNotifications))
    gen.drawKeyValue(say("Beta program", "Beta-Programm"), userData.notifications.betaProgram ? say("Joined", "Dabei") : say("Not joined", "Nicht dabei"))
    gen.drawKeyValue(say("Community events", "Community-Events"), onOff(userData.notifications.communityEvents))
  }

  // 9. Bot Settings
  if (userData.botSettings) {
    gen.drawSectionTitle(say("Old bot settings, no longer used", "Alte Bot-Einstellungen, nicht mehr in Gebrauch"))
    gen.drawKeyValue(say("Default volume", "Standardlautstärke"), userData.botSettings.defaultVolume?.toString())
    gen.drawKeyValue(say("Auto join voice", "Auto-Beitritt"), yesNo(userData.botSettings.autoJoinVoice))
    gen.drawKeyValue(say("DJ mode", "DJ-Modus"), yesNo(userData.botSettings.djMode))
    gen.drawKeyValue(say("Even volume", "Gleiche Lautstärke"), yesNo(userData.botSettings.normalizeVolume))
    gen.drawKeyValue(say("Announce tracks", "Songs ansagen"), yesNo(userData.botSettings.announceTracks))
  }

  // 10. Owned Servers
  if (userData.serverSettings && userData.serverSettings.length > 0) {
    gen.drawSectionTitle(say("Own servers (settings)", "Eigene Server (Einstellungen)"))
    const rows = userData.serverSettings.map(s => [
      s.guildId,
      formatDate(s.createdAt),
      formatDate(s.updatedAt)
    ])
    gen.drawTable([say("Server ID", "Server-ID"), say("Created", "Erstellt"), say("Last changed", "Zuletzt geändert")], rows, [150, 170, 170])
  }

  // 11. Recent Sessions
  if (userData.sessions.length > 0) {
    gen.drawSectionTitle(say("Active sessions", "Aktive Sitzungen"))
    const rows = userData.sessions.map(s => [
      s.ipAddress || "-",
      s.location || "-",
      formatDate(s.lastActive)
    ])
    gen.drawTable([say("IP address", "IP-Adresse"), say("Place", "Ort"), say("Last active", "Zuletzt aktiv")], rows, [150, 200, 140])
  }

  // 12. Login History
  if (userData.loginEvents.length > 0) {
    gen.drawSectionTitle(say("Last 50 sign-ins", "Letzte 50 Anmeldungen"))
    const rows = userData.loginEvents.map(e => [
      e.ipAddress || "-",
      e.location || "-",
      formatDate(e.createdAt)
    ])
    gen.drawTable([say("IP address", "IP-Adresse"), say("Place", "Ort"), say("Date", "Datum")], rows, [150, 200, 140])
  }

  // 13. Blog Comments
  if (userData.blogComments.length > 0) {
    gen.drawSectionTitle(say("Blog comments", "Blog-Kommentare"))
    const rows = userData.blogComments.map(c => [
      c.postIdentifier,
      c.body.substring(0, 50) + (c.body.length > 50 ? "..." : ""),
      formatDate(c.createdAt)
    ])
    gen.drawTable([say("Post", "Beitrag"), say("Comment", "Kommentar"), say("Date", "Datum")], rows, [150, 200, 140])
  }

  // 14. Blog Reactions
  if (userData.blogReactionVotes.length > 0) {
    gen.drawSectionTitle(say("Blog reactions", "Blog-Reaktionen"))
    const rows = userData.blogReactionVotes.map(r => [
      r.postIdentifier,
      r.reaction,
      formatDate(r.createdAt)
    ])
    gen.drawTable([say("Post", "Beitrag"), say("Reaction", "Reaktion"), say("Date", "Datum")], rows, [200, 100, 190])
  }

  // 15. Support Messages
  if (userData.supportThreads.length > 0) {
    gen.drawSectionTitle(say("Support messages", "Support-Nachrichten"))
    const rows = userData.supportThreads.map(t => [
      t.ticketId,
      t.body.substring(0, 50) + (t.body.length > 50 ? "..." : ""),
      formatDate(t.createdAt)
    ])
    gen.drawTable([say("Ticket ID", "Ticketnummer"), say("Message", "Nachricht"), say("Date", "Datum")], rows, [150, 200, 140])
  }

  // 16. Success Pod Requests
  if (userData.successPodRequests && userData.successPodRequests.length > 0) {
    gen.drawSectionTitle(say("Success pod requests", "Anfragen ans Betreuungsteam"))
    const rows = userData.successPodRequests.map(req => [
      req.summary.substring(0, 50) + (req.summary.length > 50 ? "..." : ""),
      req.status,
      formatDate(req.submittedAt)
    ])
    gen.drawTable([say("Summary", "Zusammenfassung"), "Status", say("Submitted", "Gesendet")], rows, [200, 100, 190])
  }

  // 16b. Records outside the account
  if (records && Object.values(records).some((rows) => rows.length)) {
    gen.drawSectionTitle(say("Other records", "Weitere Einträge"))
    for (const row of records.planNotices) gen.drawKeyValue(say("Message when plans start", "Nachricht zum Start der Pläne"), `${row.email} (${formatDate(row.createdAt)})`)
    for (const row of records.newsletter) gen.drawKeyValue("Newsletter", `${row.email} (${row.confirmedAt ? formatDate(row.confirmedAt) : say("not confirmed", "nicht bestätigt")})`)
    for (const row of records.cancellations) gen.drawKeyValue(say("Cancellation", "Kündigung"), `${row.contract} (${formatDate(row.receivedAt)})`)
    for (const row of records.infractions) gen.drawKeyValue(say("Moderation", "Moderation"), `${row.type}: ${row.reason.slice(0, 60)} (${formatDate(row.createdAt)})`)
    for (const row of records.banAppeals) gen.drawKeyValue(say("Objection", "Widerspruch"), `${row.status} (${formatDate(row.createdAt)})`)
  }

  // 17. Legal Information Page
  gen.addLegalPage()

  const pdfBytes = await doc.save()

  await logExportRequest(discordId)

  return new NextResponse(Buffer.from(pdfBytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="vectobeat-data-${discordId}.pdf"`,
    },
  })
}
