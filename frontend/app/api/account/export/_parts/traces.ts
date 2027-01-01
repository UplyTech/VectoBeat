/** Sign-ins, comments, messages and everything else. */
import type { Book } from "./book"

/** Sign-ins, comments, messages and everything else. */
export const drawTraces = ({ gen, say, formatDate, userData, records }: Book) => {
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
}
