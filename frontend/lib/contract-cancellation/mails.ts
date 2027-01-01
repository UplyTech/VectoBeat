/** The mails about a cancellation. */
import { PROVIDER, SUPPORT_EMAIL } from "../legal/company"
import { escapeMarkdown as md, renderMarkdownEmail } from "../email-templates"
import { CANCELLATION_COPY, type CancellationLanguage } from "../contract-cancellation-copy"
import { cancellationReference, type CancellationRecord } from "./input"
import { confirmLink } from "./links"

export const formatReceived = (date: Date, language: CancellationLanguage) =>
  new Intl.DateTimeFormat(language === "de" ? "de-DE" : "en-GB", {
    dateStyle: "long",
    timeStyle: "medium",
    timeZone: "Europe/Berlin",
  }).format(date)

const formatEnd = (endAt: string, language: CancellationLanguage) => {
  if (endAt === "earliest") return CANCELLATION_COPY[language].earliest
  return new Intl.DateTimeFormat(language === "de" ? "de-DE" : "en-GB", { dateStyle: "long", timeZone: "UTC" }).format(
    new Date(`${endAt}T00:00:00Z`),
  )
}

/** Lines of the declaration, the same on the page, in the customer mail and in the internal mail. */
export const cancellationSummary = (record: CancellationRecord) => {
  const t = CANCELLATION_COPY[record.language]
  return [
    [t.receivedAt, `${formatReceived(record.receivedAt, record.language)} (${record.language === "de" ? "Uhrzeit Berlin" : "Berlin time"})`],
    [t.kind, record.kind === "ordinary" ? t.ordinary : t.extraordinary],
    ...(record.reason ? [[t.reason, record.reason]] : []),
    ...(record.contract ? [[t.contract, record.contract]] : []),
    [t.endAt, formatEnd(record.endAt, record.language)],
    ...(record.name ? [[t.name, record.name]] : []),
    [t.email, record.email],
    ...(record.discordId ? [[t.discordId, record.discordId]] : []),
  ] as Array<[string, string]>
}

/**
 * Mail to the customer: fixed text only. Kind and end date come from fixed
 * choices (the date is validated as YYYY-MM-DD), so nothing typed in freely
 * reaches the recipient.
 */
export const customerConfirmationMail = (record: CancellationRecord) => {
  const de = record.language === "de"
  const t = CANCELLATION_COPY[record.language]
  const lines = [
    [de ? "Referenz" : "Reference", cancellationReference(record.id)],
    [t.receivedAt, `${formatReceived(record.receivedAt, record.language)} (${de ? "Uhrzeit Berlin" : "Berlin time"})`],
    [t.kind, record.kind === "ordinary" ? t.ordinary : t.extraordinary],
    [t.endAt, formatEnd(record.endAt, record.language)],
  ]
  const link = record.confirmToken ? confirmLink(record.confirmToken, record.language) : null
  const body = (esc: (value: string) => string, bold: (value: string) => string, linkTo: (label: string, url: string) => string) => {
    const list = lines.map(([label, value]) => `- ${bold(`${esc(label)}:`)} ${esc(value)}`).join("\n")
    const confirm = link
      ? de
        ? `\n\nMit diesem Link beenden wir laufende Abos, die zu dieser E-Mail-Adresse gehören, automatisch zum Ende der Laufzeit. Er gilt 7 Tage und nur einmal:\n\n${linkTo("Kündigung zum Laufzeitende bestätigen", link)}\n\nOhne Klick bleibt deine Kündigung trotzdem wirksam eingegangen; dann ordnen wir sie von Hand deinem Vertrag zu und schreiben dir das Enddatum.`
        : `\n\nWith this link we end running subscriptions that belong to this email address automatically at the end of the term. It is valid for 7 days and works once:\n\n${linkTo("Confirm cancellation at the end of the term", link)}\n\nWithout a click your cancellation has still been received; we then match it to your contract by hand and write to you with the end date.`
      : ""
    return de
      ? `Hallo,\n\nwir haben deine Kündigung über „Verträge hier kündigen“ erhalten. Sie gilt mit dem Absenden als eingegangen:\n\n${list}${confirm}\n\nDen vollständigen Inhalt deiner Erklärung haben wir mit dem Eingangszeitpunkt gespeichert; er wurde dir nach dem Absenden auf der Bestätigungsseite angezeigt. Bis zum Ende der Laufzeit kannst du den Plan weiter nutzen.\n\nHast du nicht gekündigt? Dann klicke nicht auf den Link und antworte bitte an ${esc(SUPPORT_EMAIL)}.\n\n${esc(PROVIDER.tradeName)}, ${esc(SUPPORT_EMAIL)}`
      : `Hello,\n\nwe have received your cancellation sent with "Cancel contracts here". It counts as received when you sent it:\n\n${list}${confirm}\n\nWe stored the full content of your declaration with the time of receipt; it was shown to you on the confirmation page after sending. You can keep using the plan until the end of the term.\n\nDid you not cancel? Then do not click the link and please reply to ${esc(SUPPORT_EMAIL)}.\n\n${esc(PROVIDER.tradeName)}, ${esc(SUPPORT_EMAIL)}`
  }
  const subject = de ? "Eingangsbestätigung deiner Kündigung bei VectoBeat" : "Confirmation of receipt of your VectoBeat cancellation"
  return {
    subject,
    text: body(
      (value) => value,
      (value) => value,
      (label, url) => `${label}: ${url}`,
    ),
    html: renderMarkdownEmail({
      language: record.language,
      title: de ? "Kündigung eingegangen" : "Cancellation received",
      intro: de ? "Eingangsbestätigung nach § 312k Abs. 4 BGB" : "Confirmation of receipt (Section 312k(4) BGB)",
      markdown: body(md, (value) => `**${value}**`, (label, url) => `[${md(label)}](${url})`),
    }),
  }
}

/**
 * F3: neutral notice to the account address of the contract holder when the
 * declaration names a known account (Discord ID) or a known address, and that
 * account address differs from the one entered. Fixed text only, so a third
 * party who knows a public Discord ID cannot cancel unnoticed.
 */
export const holderNoticeMail = (record: CancellationRecord) => {
  const de = record.language === "de"
  const when = `${formatReceived(record.receivedAt, record.language)} (${de ? "Uhrzeit Berlin" : "Berlin time"})`
  const reference = cancellationReference(record.id)
  // Review N7b: same fixed text as plain text part (esc = identity, bold = plain).
  const body = (esc: (value: string) => string, bold: (value: string) => string) =>
    de
      ? `Hallo,\n\nfür dein VectoBeat-Konto ist über „Verträge hier kündigen“ eine Kündigung eingegangen.\n\n- ${bold("Referenz:")} ${esc(reference)}\n- ${bold("Eingegangen am:")} ${esc(when)}\n\nWarst du das nicht? Dann antworte bitte an ${esc(SUPPORT_EMAIL)}. Wir ändern an deinem Vertrag nichts, bevor wir die Kündigung mit deinen Kontodaten abgeglichen haben.\n\n${esc(PROVIDER.tradeName)}`
      : `Hello,\n\na cancellation for your VectoBeat account was received via "Cancel contracts here".\n\n- ${bold("Reference:")} ${esc(reference)}\n- ${bold("Received on:")} ${esc(when)}\n\nWas this not you? Then please reply to ${esc(SUPPORT_EMAIL)}. We change nothing in your contract before we have matched the cancellation with your account details.\n\n${esc(PROVIDER.tradeName)}`
  const markdown = body(md, (value) => `**${value}**`)
  return {
    subject: de ? "Kündigung für dein VectoBeat-Konto eingegangen" : "Cancellation received for your VectoBeat account",
    text: body((value) => value, (value) => value),
    html: renderMarkdownEmail({
      language: record.language,
      title: de ? "Kündigung für dein Konto" : "Cancellation for your account",
      intro: de ? "Hinweis an die Adresse deines Kontos" : "Notice to the address of your account",
      markdown,
    }),
  }
}

/** Mail to our own support address with the full declaration, escaped. */
export const supportMail = (record: CancellationRecord) => {
  const lines = cancellationSummary({ ...record, language: "de" })
    .map(([label, value]) => `- **${md(label)}:** ${md(value)}`)
    .join("\n")
  return renderMarkdownEmail({
    language: "de",
    title: "Kündigung eingegangen",
    intro: `Referenz ${cancellationReference(record.id)}, Bestätigung: ${record.channel ?? "page_failed"}, Konto erkannt: ${record.holder ?? "nein"}`,
    markdown: `${lines}\n\nPrüfablauf: docs/operations.md, Abschnitt „Kündigungen über den Kündigungsbutton“. cancel_at nur setzen, wenn die Angaben zu den Kontodaten passen; sonst an die Konto-Adresse rückfragen.`,
  })
}
