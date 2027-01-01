/** Calls around the queue. */
import type { Words } from "@/lib/i18n/translate"
import { curl } from "./shared"

export type Endpoint = { id: string; method: string; path: string; scope: string; body: Words; curl: string; status: string; answer: string }

export const QUEUE_ENDPOINTS: Endpoint[] = [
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
]
