/** Mails about changed settings and keys. */
import { escapeMarkdown as md, renderDetailsEmail, renderMarkdownEmail } from "@/lib/email-templates"
import type { Words } from "@/lib/i18n/translate"
import type { UiLanguage } from "@/lib/ui-language-detect"
import { speaker, SECURITY_BUTTON, normalizedAppUrl } from "./common"

const NOTIFICATION_LABELS: Record<string, Words> = {
  maintenanceAlerts: { en: "Maintenance alerts", de: "Wartungshinweise" },
  downtimeAlerts: { en: "Downtime alerts", de: "Hinweise bei Ausfällen" },
  releaseNotes: { en: "Release notes", de: "Neuerungen" },
  securityNotifications: { en: "Security alerts", de: "Sicherheitshinweise" },
  betaProgram: { en: "Beta program", de: "Beta-Programm" },
  communityEvents: { en: "Community events", de: "Community-Events" },
}

/** The mail after someone changed which notifications they get. */
export const notificationSettingsMail = ({
  to,
  notifications,
  language,
}: {
  to: string
  notifications: Record<string, unknown>
  language: UiLanguage
}) => {
  const say = speaker(language)
  const title = say({ en: "Your notifications were changed", de: "Deine Benachrichtigungen wurden geändert" })
  return {
    about: "securityNotifications" as const,
    to,
    subject: title,
    preview: say({ en: "This is what we write to you about from now on.", de: "Darüber schreiben wir dir ab jetzt." }),
    html: renderDetailsEmail({
      language,
      title,
      intro: say({ en: "This is what we write to you about from now on:", de: "Darüber schreiben wir dir ab jetzt:" }),
      rows: Object.entries(NOTIFICATION_LABELS)
        .filter(([key]) => key in notifications)
        .map(([key, label]) => [say(label), notifications[key] ? say({ en: "On", de: "An" }) : say({ en: "Off", de: "Aus" })]),
      message: say({
        en: "That was not you? Then change your Discord password and write to our support.",
        de: "Das warst du nicht? Dann ändere dein Discord-Passwort und schreib unserem Support.",
      }),
      button: { label: say(SECURITY_BUTTON), url: `${normalizedAppUrl}/account` },
    }),
  }
}

export type ApiTokenMailEvent = "expired" | "revoked" | "enable" | "disable" | "mark_leak" | "clear_leak"

/** Mails about an API token of the Control Panel. `label` is the name its owner gave it. */
export const apiTokenMail = ({ event, label, language }: { event: ApiTokenMailEvent; label: string; language: UiLanguage }) => {
  const say = speaker(language)
  const name = md(label)
  const texts: Record<ApiTokenMailEvent, Words<{ subject: string; body: string }>> = {
    expired: {
      en: { subject: "An API token has expired", body: `The API token **${name}** has reached its end date and no longer works. If you still need it, create a new one.` },
      de: { subject: "Ein API-Schlüssel ist abgelaufen", body: `Der API-Schlüssel **${name}** hat sein Enddatum erreicht und funktioniert nicht mehr. Brauchst du ihn noch, leg einen neuen an.` },
    },
    revoked: {
      en: { subject: "An API token was deleted", body: `The API token **${name}** was deleted. Programs that use it no longer have access.` },
      de: { subject: "Ein API-Schlüssel wurde gelöscht", body: `Der API-Schlüssel **${name}** wurde gelöscht. Programme, die ihn nutzen, haben keinen Zugriff mehr.` },
    },
    enable: {
      en: { subject: "An API token was turned on", body: `The API token **${name}** works again.` },
      de: { subject: "Ein API-Schlüssel wurde eingeschaltet", body: `Der API-Schlüssel **${name}** funktioniert wieder.` },
    },
    disable: {
      en: { subject: "An API token was turned off", body: `The API token **${name}** was turned off. Programs that use it have no access until you turn it on again.` },
      de: { subject: "Ein API-Schlüssel wurde ausgeschaltet", body: `Der API-Schlüssel **${name}** wurde ausgeschaltet. Programme, die ihn nutzen, haben keinen Zugriff, bis du ihn wieder einschaltest.` },
    },
    mark_leak: {
      en: { subject: "An API token was reported as leaked", body: `The API token **${name}** was reported as leaked, so we turned it off. Create a new one and delete the old one.` },
      de: { subject: "Ein API-Schlüssel wurde als öffentlich gemeldet", body: `Der API-Schlüssel **${name}** wurde als öffentlich bekannt gemeldet. Deshalb haben wir ihn ausgeschaltet. Leg einen neuen an und lösch den alten.` },
    },
    clear_leak: {
      en: { subject: "The leak report for an API token was withdrawn", body: `The API token **${name}** is no longer marked as leaked. It stays off until you turn it on.` },
      de: { subject: "Die Meldung zu einem API-Schlüssel wurde zurückgenommen", body: `Der API-Schlüssel **${name}** gilt nicht mehr als öffentlich bekannt. Er bleibt aus, bis du ihn einschaltest.` },
    },
  }
  const { subject, body } = say(texts[event])
  return {
    subject,
    preview: subject,
    html: renderMarkdownEmail({
      language,
      title: subject,
      markdown: body,
      button: { label: say({ en: "Open the Control Panel", de: "Control Panel öffnen" }), url: `${normalizedAppUrl}/control-panel` },
    }),
  }
}
