/** Events and how to check them. */
import type { Words } from "@/lib/i18n/translate"

export const WEBHOOK_EXAMPLE = `{
  "ts": 1798303448581,
  "event": "track_start",
  "guildId": "123456789012345678",
  "shardId": 0,
  "source": "bot",
  "data": {
    "track": {
      "title": "Low Tide FM",
      "author": "Ana Quell",
      "identifier": "abc123",
      "uri": "https://www.youtube.com/watch?v=abc123",
      "duration": 171000
    },
    "requester": "234567890123456789",
    "queue_length": 4,
    "queue_duration_ms": 803000
  }
}`

/** Sent by the bot (queue_telemetry_service.py, alert_service.py), the Stripe webhook and POST /api/v1/webhooks/test. */
export const WEBHOOK_EVENTS: Array<{ name: string; when: Words; data: string }> = [
  { name: "track_start", when: { en: "A song starts.", de: "Ein Lied beginnt." }, data: "track, requester, queue_length, queue_duration_ms" },
  { name: "dj_override", when: { en: "Someone skips a song with /skip.", de: "Jemand überspringt ein Lied mit /skip." }, data: "track, actor_id, queue_length, queue_duration_ms" },
  { name: "queue_idle", when: { en: "The last song of the queue has ended.", de: "Das letzte Lied der Warteschlange ist zu Ende." }, data: "last_track, autoplay_active, queue_length, queue_duration_ms" },
  { name: "incident_created", when: { en: "A song could not be loaded. Only sent if “Answered first” is on.", de: "Ein Lied ließ sich nicht laden. Kommt nur, wenn „Zuerst beantwortet“ an ist." }, data: "safety: { guildId, timestamp, message, track, priority }" },
  { name: "billing_usage", when: { en: "The plan of the server changes or is renewed.", de: "Der Plan des Servers ändert sich oder wird verlängert." }, data: "status, tier, monthlyPrice, currency, periodStart, periodEnd, stripeSubscriptionId, stripeCustomerId" },
  { name: "test", when: { en: "You send a test with POST /webhooks/test.", de: "Du schickst einen Test mit POST /webhooks/test." }, data: "message" },
]

export const VERIFY_JS = `import { createHmac, timingSafeEqual } from "node:crypto"

export function isFromVectoBeat(rawBody, signature, secret) {
  const expected = createHmac("sha256", secret).update(rawBody).digest()
  const received = Buffer.from(signature ?? "", "hex")
  return received.length === expected.length && timingSafeEqual(received, expected)
}`

export const VERIFY_PYTHON = `import hashlib
import hmac


def is_from_vectobeat(raw_body: bytes, signature: str, secret: str) -> bool:
    expected = hmac.new(secret.encode(), raw_body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature or "")`
