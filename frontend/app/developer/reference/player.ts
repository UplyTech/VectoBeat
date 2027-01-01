/** Calls around the player. */
import type { Endpoint } from "./queue"
import { curl } from "./shared"

export const PLAYER_ENDPOINTS: Endpoint[] = [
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
