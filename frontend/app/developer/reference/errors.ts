/** What errors mean. */
import type { Words } from "@/lib/i18n/translate"

export const ERROR_EXAMPLE = `{
  "error": {
    "code": "nothing_playing",
    "message": "Nothing is playing right now."
  }
}`

export const ERRORS: Array<{ status: string; codes: string[]; body: Words }> = [
  { status: "400", codes: ["invalid_json", "invalid_query", "invalid_position", "invalid_volume"], body: { en: "Something in your call is wrong. The message says what.", de: "Etwas an deiner Anfrage stimmt nicht. Die Meldung sagt, was." } },
  { status: "401", codes: ["invalid_token", "token_disabled", "token_expired"], body: { en: "The token is missing, wrong, switched off or has expired.", de: "Der Schlüssel fehlt, ist falsch, abgeschaltet oder abgelaufen." } },
  { status: "403", codes: ["plan_required", "missing_scope", "local_mode"], body: { en: "The server has no Pro plan, the token lacks the scope for this call, or a copy of VectoBeat runs without a licence.", de: "Der Server hat kein Pro, dem Schlüssel fehlt die Berechtigung für diese Anfrage, oder eine Kopie von VectoBeat läuft ohne Lizenz." } },
  { status: "404", codes: ["nothing_found", "unknown_action", "bot_not_on_server"], body: { en: "No song matches, the action does not exist, or the bot is not on the server.", de: "Kein Lied passt, die Aktion gibt es nicht, oder der Bot ist nicht auf dem Server." } },
  { status: "409", codes: ["not_connected", "nothing_playing", "no_voice_channel", "missing_permission", "queue_changed", "queue_full", "source_not_in_plan", "youtube_off", "webhooks_disabled", "missing_endpoint"], body: { en: "The call is fine, but it does not fit right now. For example, nothing is playing.", de: "Die Anfrage ist richtig, passt aber gerade nicht. Zum Beispiel läuft keine Musik." } },
  { status: "413", codes: ["body_too_large"], body: { en: "The body has more than 10,000 characters.", de: "Der Inhalt hat mehr als 10.000 Zeichen." } },
  { status: "429", codes: ["rate_limited"], body: { en: "Too many calls. The Retry-After header says how many seconds to wait.", de: "Zu viele Anfragen. Der Header Retry-After sagt, wie viele Sekunden du warten sollst." } },
  { status: "502", codes: ["bot_error", "webhook_failed"], body: { en: "The bot could not do it, or your webhook address did not accept the test.", de: "Der Bot konnte es nicht ausführen, oder deine Webhook-Adresse hat den Test nicht angenommen." } },
  { status: "503", codes: ["bot_unreachable", "storage_unavailable", "temporarily_unavailable"], body: { en: "We have a problem on our side. Try again a little later.", de: "Bei uns klemmt etwas. Versuch es etwas später noch einmal." } },
]
