# Queue Telemetry Webhook

VectoBeat can emit real-time queue lifecycle events (play, skip, finish) to an external webhook so dashboards or bots can reflect the current playback state.

## Configuration
```
queue_telemetry:
  enabled: true
  endpoint: "https://webhook.example.com/vecto"
  api_key: "optional-shared-secret"
  include_guild_metadata: true
```

Environment variables (`QUEUE_TELEMETRY_ENABLED`, `QUEUE_TELEMETRY_ENDPOINT`, `QUEUE_TELEMETRY_API_KEY`, `QUEUE_TELEMETRY_INCLUDE_GUILD`) override YAML values. When `include_guild_metadata` is `true`, `guild_id` and `shard_id` will be set on each payload; disable this if you want to anonymise guild identifiers.

## Payloads
Every request is a JSON document with this envelope:

```json
{
  "ts": 1700000000,
  "event": "play",
  "guild_id": 123456789012345678,
  "shard_id": 0,
  "data": {
    "track": {
      "title": "Song Title",
      "author": "Artist",
      "identifier": "yt-abc123",
      "uri": "https://youtu.be/abc123",
      "duration": 210000,
      "requester": 555555555555555555
    },
    "actor_id": 222222222222222222,
    "queue_length": 6,
    "queue_duration_ms": 534000
  }
}
```

`event` values you can expect:
- `play` — dispatched when a track starts playing.
- `skip` — dispatched after `/skip` or a successful `/voteskip`, including the actor id.
- `queue_finished` — emitted when the queue is exhausted (no autoplay).

## Analytics modes & filters
- The analytics mode comes from the control panel server settings (`analyticsMode`): `basic` redacts most fields, `advanced` sends full payloads, and `predictive` adds hints (remaining tracks, projected idle seconds).
- Webhook preferences (enabled + allowed events) are fetched from the control panel and cached for 5 minutes per guild.
- All payloads are sent sequentially; return 2xx responses to keep the pipeline healthy. Non-2xx responses are logged for operators to review.

## Webhooks of a server
Without an explicit endpoint the bot sends to `/api/telemetry/ingest` of the control panel. It needs `QUEUE_TELEMETRY_ENABLED=true`, `include_guild_metadata: true` and a key the control panel accepts (`TELEMETRY_INGEST_TOKEN`, else `SERVER_SETTINGS_API_KEY`, else `CONTROL_PANEL_API_KEY`). `frontend/lib/telemetry-webhooks.ts` then forwards the event to the address the server has saved:

```json
{"ts": 1700000000000, "event": "track_start", "guildId": "123456789012345678", "shardId": 0, "source": "bot", "data": {}}
```

| Sent by | Event for the server |
| --- | --- |
| bot `play` | `track_start` |
| bot `skip` | `dj_override` |
| bot `queue_finished` | `queue_idle` |
| bot `incident_created` (needs `priorityCare`) | `incident_created` |
| Stripe webhook | `billing_usage` |
| `POST /api/v1/webhooks/test` | `test`, ignores the event filter |

- `x-vectobeat-signature` is the hex HMAC-SHA256 of the raw body with the saved secret. Without a secret there is no header.
- One attempt, 5 seconds, no redirects, 2xx counts as delivered.
- In production, addresses in private networks are refused.
- Discord ids arrive as strings.
