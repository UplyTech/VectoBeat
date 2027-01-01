/** Music, community and settings. */
import type { Book } from "./book"

/** Music, community and settings. */
export const drawUse = ({ gen, say, yesNo, onOff, formatDate, userData, music, voice, connections, communityData }: Book) => {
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
}
