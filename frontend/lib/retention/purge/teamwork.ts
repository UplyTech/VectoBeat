/** Forum, translations, mails and what the team logs. */
import { monthsBefore, RETENTION, daysBefore } from "../periods"
import type { PurgeTools } from "./steps"

export const purgeTeamwork = async ({ db, now, step, count }: PurgeTools) => {
  await step("apiTokenEvents", async () =>
    count(await db.apiTokenEvent.deleteMany({ where: { createdAt: { lt: monthsBefore(now, RETENTION.auditEventMonths) } } })),
  )

  await step("forumEvents", async () =>
    count(await db.forumEvent.deleteMany({ where: { createdAt: { lt: monthsBefore(now, RETENTION.auditEventMonths) } } })),
  )

  // Settled reports are moderation data. Open ones stay until somebody has looked at them.
  await step("communityReports", async () =>
    count(await db.communityReport.deleteMany({ where: { status: { in: ["removed", "kept"] }, createdAt: { lt: monthsBefore(now, RETENTION.moderationMonths) } } })),
  )

  // Accepted translations are part of the website and stay.
  await step("translationSuggestions", async () =>
    count(await db.translationSuggestion.deleteMany({ where: { status: "declined", updatedAt: { lt: monthsBefore(now, RETENTION.declinedTranslationMonths) } } })),
  )

  await step("translators", async () =>
    count(await db.translator.deleteMany({ where: { state: "out", decidedAt: { lt: daysBefore(now, RETENTION.declinedTranslatorDays) } } })),
  )

  // "never" is a wish of the server and holds until somebody takes it back.
  await step("supportAccess", async () =>
    count(await db.supportAccess.deleteMany({ where: { NOT: { state: "never" }, createdAt: { lt: monthsBefore(now, RETENTION.supportMonths) } } })),
  )

  await step("alwaysOnRequests", async () =>
    count(await db.alwaysOnRequest.deleteMany({ where: { NOT: { state: "granted" }, createdAt: { lt: monthsBefore(now, RETENTION.supportMonths) } } })),
  )

  // Mails that belong to a ticket go together with it, see above.
  await step("supportMails", async () =>
    count(
      await db.supportMail.deleteMany({
        where: {
          ticketId: null,
          OR: [{ receivedAt: { lt: monthsBefore(now, RETENTION.supportMonths) } }, { status: "spam", receivedAt: { lt: daysBefore(now, RETENTION.spamMailDays) } }],
        },
      }),
    ),
  )

  await step("teamAudit", async () =>
    count(await db.teamAudit.deleteMany({ where: { createdAt: { lt: monthsBefore(now, RETENTION.auditEventMonths) } } })),
  )

  await step("settingHistory", async () => (await import("@/lib/settings/store")).tidyHistory(db, now))

  await step("uplytechEvents", async () =>
    count(await db.uplytechEvent.deleteMany({ where: { createdAt: { lt: daysBefore(now, RETENTION.uplytechEventDays) } } })),
  )

  await step("dataExportRequests", async () =>
    count(await db.dataExportRequest.deleteMany({ where: { createdAt: { lt: daysBefore(now, RETENTION.dataExportLogDays) } } })),
  )
}
