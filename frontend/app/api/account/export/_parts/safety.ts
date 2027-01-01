/** Linked accounts, plans and security. */
import type { Book } from "./book"

/** Linked accounts, plans and security. */
export const drawSafety = ({ gen, say, formatDate, onOff, yesNo, userData }: Book) => {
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
}
