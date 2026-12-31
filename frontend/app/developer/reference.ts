import type { Words } from "@/lib/i18n/translate"
import { siteUrl } from "@/lib/seo"

export const API_BASE = `${siteUrl}/api/v1`

const curl = (path: string, method = "GET", body?: string) =>
  [
    `curl ${method === "GET" ? "" : `-X ${method} `}"${API_BASE}${path}" \\`,
    `  -H "Authorization: Bearer $VECTOBEAT_TOKEN"${body ? " \\" : ""}`,
    ...(body ? [`  -H "Content-Type: application/json" \\`, `  -d '${body}'`] : []),
  ].join("\n")

type Endpoint = { id: string; method: string; path: string; scope: string; body: Words; curl: string; status: string; answer: string }

/** The routes under app/api/v1. Answers and limits are those of lib/api-v1.ts. */
export const ENDPOINTS: Endpoint[] = [
  {
    id: "queue",
    method: "GET",
    path: "/queue",
    scope: "queue.read",
    body: {
      en: "The song that is playing and up to 200 songs after it. duration and elapsed are in milliseconds. queueLength counts all songs that are waiting. requester is the Discord ID of the person who added the song.",
      de: "Das Lied, das gerade läuft, und bis zu 200 Lieder danach. duration und elapsed sind in Millisekunden. queueLength zählt alle wartenden Lieder. requester ist die Discord-ID der Person, die das Lied hinzugefügt hat.",
    },
    curl: curl("/queue"),
    status: "200",
    answer: `{
  "guildId": "123456789012345678",
  "connected": true,
  "paused": false,
  "volume": 70,
  "elapsed": 83000,
  "nowPlaying": {
    "title": "Paper Satellites",
    "author": "Mono Fields",
    "duration": 242000,
    "uri": "https://www.youtube.com/watch?v=...",
    "requester": "234567890123456789"
  },
  "queue": [
    {
      "position": 1,
      "title": "Low Tide FM",
      "author": "Ana Quell",
      "duration": 171000,
      "uri": "https://www.youtube.com/watch?v=...",
      "requester": "234567890123456789"
    }
  ],
  "queueLength": 1
}`,
  },
  {
    id: "add",
    method: "POST",
    path: "/queue/tracks",
    scope: "queue.write",
    body: {
      en: "Adds a song to the end of the queue. query is a song name or a link, up to 500 characters. A link to a playlist adds all its songs, as far as they fit. If the bot is not in a voice channel yet, it joins the one with the most people. The song is listed under the person who created the token.",
      de: "Hängt ein Lied an die Warteschlange. query ist ein Liedname oder ein Link, höchstens 500 Zeichen. Ein Link zu einer Playlist fügt alle Lieder hinzu, soweit sie passen. Ist der Bot noch in keinem Sprachkanal, geht er in den mit den meisten Leuten. Das Lied steht unter dem Namen der Person, die den Schlüssel erstellt hat.",
    },
    curl: curl("/queue/tracks", "POST", '{"query": "Mono Fields Rooftop Static"}'),
    status: "201",
    answer: `{
  "added": 1,
  "title": "Rooftop Static"
}`,
  },
  {
    id: "remove",
    method: "DELETE",
    path: "/queue/tracks/{position}",
    scope: "queue.write",
    body: {
      en: "Removes a song. Position 1 is the next song. The queue can move while you send the call. Add the title and the song is only removed if it still stands at this position.",
      de: "Entfernt ein Lied. Position 1 ist das nächste Lied. Die Warteschlange kann sich bewegen, während du die Anfrage schickst. Gib den Titel mit an, dann wird das Lied nur entfernt, wenn es noch an dieser Stelle steht.",
    },
    curl: curl("/queue/tracks/1?title=Low%20Tide%20FM", "DELETE"),
    status: "200",
    answer: `{
  "removed": 1
}`,
  },
  {
    id: "player",
    method: "POST",
    path: "/player/{action}",
    scope: "queue.write",
    body: {
      en: "action is pause, resume, skip or volume. Only volume needs a body, with a whole number from 0 to 200.",
      de: "action ist pause, resume, skip oder volume. Nur volume braucht einen Inhalt, mit einer ganzen Zahl von 0 bis 200.",
    },
    curl: `${curl("/player/skip", "POST")}\n\n${curl("/player/volume", "POST", '{"volume": 60}')}`,
    status: "200",
    answer: `{
  "ok": true
}`,
  },
  {
    id: "history",
    method: "GET",
    path: "/history",
    scope: "queue.read",
    body: {
      en: "The last 200 songs that were played, the newest first.",
      de: "Die letzten 200 gespielten Lieder, das neueste zuerst.",
    },
    curl: curl("/history"),
    status: "200",
    answer: `{
  "guildId": "123456789012345678",
  "tracks": [
    {
      "title": "Paper Satellites",
      "author": "Mono Fields",
      "duration": 242000,
      "uri": "https://www.youtube.com/watch?v=...",
      "requester": "234567890123456789",
      "playedAt": "2026-12-26T18:16:00.000000+00:00"
    }
  ]
}`,
  },
  {
    id: "test",
    method: "POST",
    path: "/webhooks/test",
    scope: "integrations.manage",
    body: {
      en: "Sends the event test to your webhook address and tells you which status your address answered with.",
      de: "Schickt das Ereignis test an deine Webhook-Adresse und sagt dir, mit welchem Status sie geantwortet hat.",
    },
    curl: curl("/webhooks/test", "POST"),
    status: "200",
    answer: `{
  "delivered": true,
  "status": 204
}`,
  },
]

export const JS_EXAMPLE = `const API = "${API_BASE}"

async function vectobeat(method, path, body) {
  const response = await fetch(API + path, {
    method,
    headers: {
      Authorization: \`Bearer \${process.env.VECTOBEAT_TOKEN}\`,
      "Content-Type": "application/json",
    },
    body: body && JSON.stringify(body),
  })
  const answer = await response.json()
  if (!response.ok) throw new Error(\`\${answer.error.code}: \${answer.error.message}\`)
  return answer
}

const added = await vectobeat("POST", "/queue/tracks", { query: "Mono Fields Rooftop Static" })
console.log(added.title)

const { nowPlaying, queue } = await vectobeat("GET", "/queue")
console.log(nowPlaying?.title, queue.length)`

export const PYTHON_EXAMPLE = `import os
import requests

API = "${API_BASE}"
HEADERS = {"Authorization": f"Bearer {os.environ['VECTOBEAT_TOKEN']}"}


def vectobeat(method, path, body=None):
    response = requests.request(method, API + path, headers=HEADERS, json=body, timeout=15)
    answer = response.json()
    if not response.ok:
        raise RuntimeError(f"{answer['error']['code']}: {answer['error']['message']}")
    return answer


added = vectobeat("POST", "/queue/tracks", {"query": "Mono Fields Rooftop Static"})
print(added["title"])

state = vectobeat("GET", "/queue")
print(state["nowPlaying"], len(state["queue"]))`

export const ERROR_EXAMPLE = `{
  "error": {
    "code": "nothing_playing",
    "message": "Nothing is playing right now."
  }
}`

export const ERRORS: Array<{ status: string; codes: string[]; body: Words }> = [
  { status: "400", codes: ["invalid_json", "invalid_query", "invalid_position", "invalid_volume"], body: { en: "Something in your call is wrong. The message says what.", de: "Etwas an deiner Anfrage stimmt nicht. Die Meldung sagt, was." } },
  { status: "401", codes: ["invalid_token", "token_disabled", "token_expired"], body: { en: "The token is missing, wrong, switched off or has expired.", de: "Der Schlüssel fehlt, ist falsch, abgeschaltet oder abgelaufen." } },
  { status: "403", codes: ["plan_required", "missing_scope"], body: { en: "The server has no Pro plan, or the token lacks the scope for this call.", de: "Der Server hat kein Pro, oder dem Schlüssel fehlt die Berechtigung für diese Anfrage." } },
  { status: "404", codes: ["nothing_found", "unknown_action", "bot_not_on_server"], body: { en: "No song matches, the action does not exist, or the bot is not on the server.", de: "Kein Lied passt, die Aktion gibt es nicht, oder der Bot ist nicht auf dem Server." } },
  { status: "409", codes: ["not_connected", "nothing_playing", "no_voice_channel", "missing_permission", "queue_changed", "queue_full", "source_not_in_plan", "youtube_off", "webhooks_disabled", "missing_endpoint"], body: { en: "The call is fine, but it does not fit right now. For example, nothing is playing.", de: "Die Anfrage ist richtig, passt aber gerade nicht. Zum Beispiel läuft keine Musik." } },
  { status: "413", codes: ["body_too_large"], body: { en: "The body has more than 10,000 characters.", de: "Der Inhalt hat mehr als 10.000 Zeichen." } },
  { status: "429", codes: ["rate_limited"], body: { en: "Too many calls. The Retry-After header says how many seconds to wait.", de: "Zu viele Anfragen. Der Header Retry-After sagt, wie viele Sekunden du warten sollst." } },
  { status: "502", codes: ["bot_error", "webhook_failed"], body: { en: "The bot could not do it, or your webhook address did not accept the test.", de: "Der Bot konnte es nicht ausführen, oder deine Webhook-Adresse hat den Test nicht angenommen." } },
  { status: "503", codes: ["bot_unreachable", "storage_unavailable", "temporarily_unavailable"], body: { en: "We have a problem on our side. Try again a little later.", de: "Bei uns klemmt etwas. Versuch es etwas später noch einmal." } },
]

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
