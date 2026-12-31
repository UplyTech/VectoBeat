# Connections and push messages

What other services and devices hear about the music. Everything is off until a person or a server switches it on, and a service without its keys is not offered at all. The team enters them under Settings, Connections (`docs/settings.md`).

| Service | Belongs to | Where | Needs |
| --- | --- | --- | --- |
| Last.fm | a person | Account, Other accounts | `LASTFM_API_KEY`, `LASTFM_API_SECRET` |
| ListenBrainz | a person | Account, Other accounts | nothing, people paste their own key |
| Twitch chat | a server | Control Panel, Connections | `TWITCH_CLIENT_ID`, `TWITCH_CLIENT_SECRET` |
| Overlay for OBS | a server | Control Panel, Connections | nothing |
| Home Assistant, Stream Deck | a server | API v1 with an API key (Pro) | nothing, see [examples](./examples) |
| Push messages | a person, per device | Account, Messages | `PUSH_VAPID_*` |

`DATA_ENCRYPTION_KEY` has to be set. Without it no key of somebody else is stored.

## What the owner has to set up
- **Twitch**: [dev.twitch.tv/console](https://dev.twitch.tv/console), register an application, type "Confidential", redirect address `https://<domain>/api/connections/twitch/callback`. VectoBeat asks only for `user:write:chat`.
- **Last.fm**: [last.fm/api/account/create](https://www.last.fm/api/account/create). Callback address `https://<domain>/api/account/connections/lastfm/callback`.
- **Push**: `npx web-push generate-vapid-keys` once, then the three `PUSH_VAPID_*`. The subject is `mailto:` with your address. Another pair later ends all registrations.
- The tables come with the migrations, which run when the website starts (`docs/operations.md`).

## How it works
The bot asks `GET /api/bot/connections` every two minutes who wants something and sends events only for those, collected every five seconds with `POST` (`bot/src/services/connections_service.py`). The website holds the keys and talks to the services (`frontend/lib/connections`).

- A song counts as heard after half of it or four minutes, for people who were in the voice channel that long. Pauses do not count. Radio, quiz and greetings are never reported.
- If a service refuses a key, the connection is marked as broken and not used again until somebody connects anew.
- The overlay shows title, artist, cover and place in the song. Its address contains a secret; "New address" replaces it. `?side=right` and `?cover=0` change the look.

## Push messages
`frontend/lib/push`, `frontend/public/sw.js`. Four kinds: the own song is next, a planned evening begins, the bot is offline (after three missed minutes) and back, support has answered. The text of a support answer is not in the message.

- The browser asks for permission only when somebody switches something on. The service worker is registered at that moment, not before.
- Switching everything off deletes the device here and unregisters the service worker. Devices that no longer exist are deleted when their service says so.
- Only the push services of Google, Mozilla, Microsoft and Apple are accepted as an address.
- On an iPhone it works only from the home screen (`app/manifest.ts`).
- With several instances, Redis decides which one watches the bot. `RETENTION_JOBS_DISABLED=true` switches the watching off together with the other jobs.

## Stored data
| Table | What | Until |
| --- | --- | --- |
| `user_connections` | Service, account name, encrypted key, times | Disconnect or deletion of the account |
| `server_connections` | The same for Twitch, and the address of the overlay | Disconnect, or deletion of the account that made it |
| `push_devices` | Encrypted address and keys, browser, language, choices | Switched off, removed, gone, or deletion of the account |
