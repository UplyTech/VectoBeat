# Licence of an installation

What is allowed and what it costs is in [LICENSING.md](../LICENSING.md). This page is about the technical side.

## What happens without a licence

| Part | Local mode |
| --- | --- |
| Bot | Answers on one Discord server, the one it joined first. On the others it says that it has no licence. It never leaves a server by itself |
| Website | Answers on `localhost`, in private networks (`10.x`, `172.16.x` to `172.31.x`, `192.168.x`, `.local`) and to containers next to it. Everybody else gets a page that says why |

For development that is enough, and nothing has to be set up.

## Set up a licence

1. Ask for one: [vectobeat.uplytech.de/licence](https://vectobeat.uplytech.de/licence).
2. Put the key into `.env`, for bot and website together:

   ```bash
   VECTOBEAT_LICENSE_KEY=ULT-VBS-…
   ```

3. Start both again. `python3 scripts/validate_env.py` notices before a deploy if the key is missing for a
   public address.

| Variable | Meaning |
| --- | --- |
| `VECTOBEAT_LICENSE_KEY` | The key. It is a secret and appears neither in the log nor in the stored file |
| `LICENSE_API_URL` | Address of the licence server, `https://api.uplytech.de` if empty |
| `LICENSE_PUBLIC_KEYS` | Public keys of UplyTech as `number:key`, separated by commas. Only counts as long as none is built in (`bot/src/licensing/keys.py` and `frontend/lib/license/keys.ts`) |

These values are only in `.env`, not in the Control Panel, because they count before anything else starts.

## What it is bound to

| Part | Bound to | Changes with |
| --- | --- | --- |
| Bot | The number of its Discord application, which is part of its token | Another bot |
| Website | The address in `NEXT_PUBLIC_URL` and `DISCORD_CLIENT_ID` | Another address |

Each of the two takes one seat of the licence. So a licence for one installation has two seats, and when both
are taken, the same key works nowhere else. A new server or a new container changes nothing. For another bot
or address, UplyTech frees the seat first.

## What is stored

After the first start the licence lies encrypted in `bot/data/licence-….sealed` and, for the website, in
`uploads/licence/licence-….sealed`, both in the volumes of `docker-compose.yml`. The file can only be read by
the bot or website it belongs to. Without it, the key fetches a new one.

Bot and website send the key once, and then about twice a day a short message: what they are bound to (as a
checksum), their name (`VectoBeat bot <application>`, `VectoBeat website <address>`), the version and the time. No data of
servers or people.

## If the licence server is away

| Situation | What happens |
| --- | --- |
| There was a valid licence before | Everything keeps running without limits, however long it takes. The team gets a message |
| There has never been one | Local mode. It asks again every five minutes |
| The licence server refuses, because the licence was withdrawn or has ended | Local mode, and a message to the team |
| Something in between answers, such as an error page of a proxy | Counts as away, not as a refusal |

Answers only count with a valid signature of UplyTech. The team sees the state under Team, System, and the bot
names it in its status as `licence`.

## For UplyTech: issue a licence

1. The product `vectobeat-server` comes with the seed of the UplyTech API.
2. Issue a licence, for the bot and the website together:

   ```bash
   uplytech license create --product vectobeat-server --tenant 1 --type perpetual --seats 2
   ```

3. The public key for signatures belongs into `BUILT_IN` in both files above, with the same number. Until then,
   `LICENSE_PUBLIC_KEYS` has to be set.
