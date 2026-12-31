# Data protection: register, recipients and periods

Pre-check for issues #33 and #55. It does not replace a lawyer or a tax adviser. What users read is in `frontend/lib/legal`; this page is for the team and names where in the code each promise is kept.

Responsible is Tim Hauke, UplyTech (address in `frontend/lib/legal/company.ts`). VectoBeat is responsible itself for the data of people on a Discord server and does not act on behalf of the owner of the server (privacy policy, section 6).

## 1. Register of processing (Art. 30(1) GDPR)

| What for | Whose data | Which data | Legal basis | Kept |
| --- | --- | --- | --- | --- |
| Website and server logs | visitors | IP address, time, address, browser | Art. 6(1)(f) | web server 7 days, system 30 days, containers by size |
| Account and sign-in | people with an account | Discord ID, name, avatar, mail, servers with rights, own entries | Art. 6(1)(b) | until the account is deleted |
| Safety of the account | people with an account | sessions and sign-ins with shortened IP address, second factor (encrypted) | Art. 6(1)(f), Art. 32 | 90 days |
| Music on servers | everyone who uses the bot | IDs, commands, queue, playlists, settings, favourites, greeting | Art. 6(1)(b) and (f) | until deleted; recommendations 90 days; bot logs 14 days |
| Song history of a server | who adds songs | Discord ID with the song | Art. 6(1)(f) | ID 24 hours, longer only with consent; the last 500 songs |
| Personal statistics | only who switches it on | songs heard with time | Art. 6(1)(a) | until switched off or deleted |
| Paid plans | buyers | name, mail, address, plan, payment state; no card data | Art. 6(1)(b) and (c) | invoices 8 years, contract data 3 years from the end of the year |
| Support and contact | who writes to us | message, answers, server, name | Art. 6(1)(b) and (f) | 12 months, about contracts 3 years from the end of the year |
| Forum, ideas, reviews, profiles | who takes part | texts, votes, achievements, consent | Art. 6(1)(a), (b) and (f) | until deleted; moderation and logs 12 months |
| Translators and testers | who signs up | Discord ID, name, language or server | Art. 6(1)(a), (b) and (f) | until taken back; declined translators 90 days, declined texts 12 months |
| Newsletter and notices | who signs up | mail, time of consent, device keys (encrypted) | Art. 6(1)(a) | until taken back; unconfirmed 30 days |
| Page statistics | who agrees in the banner | page, country, browser, keyed check value instead of the IP address | Art. 6(1)(a), § 25(1) TDDDG | 14 months |
| Work of the team | team | who changed or looked at what, and when | Art. 6(1)(f), Art. 32 | 12 months; steps on a single account and history of settings 90 days |
| Shared administration by UplyTech (off by default) | servers, team | plan, state and end of a server; number of a ticket; who looked | Art. 6(1)(f) | reports 90 days, undelivered 7 days, log 12 months |

The periods live in `RETENTION` in `frontend/lib/retention.ts` and are kept by a daily job. `tests/retention-purge.test.ts` and `tests/legal-texts.test.ts` compare them with the policy. Change both together.

## 2. Recipients and processors

| Who | Where | For | Role | Contract under Art. 28 |
| --- | --- | --- | --- | --- |
| 24fire GmbH | Germany | server | processor | the owner has to have it signed and filed |
| Cloudflare, Inc. | USA | domains, proxy | processor | Data Processing Addendum, part of the terms |
| Functional Software, Inc. (Sentry) | USA | error reports, off by default | processor | accept the DPA in the account **before** `SENTRY_DSN` is entered |
| Stripe Payments Europe, Ltd. | Ireland | payments, off by default | processor and own responsibility | part of the Stripe Services Agreement |
| Discord Inc. | USA | sign-in, bot | own responsibility | none needed |
| CrowdSec SAS | France | protection against attacks | own responsibility for the block list | check once |
| Last.fm, ListenBrainz, Twitch, push services of the browsers | USA | only what a person connects | own responsibility | none needed |
| LRCLIB, Radio Browser, music sources | various | search words without a person | no personal data | none needed |

Mail goes through an own server. Fonts, scripts, icons and song covers (`/cover`) come from the own server. `frontend/lib/csp.mjs` forbids browsers everything else apart from Discord pictures and Stripe, and `tests/csp-single-source.test.ts` checks it.

Companies that want a contract with us under Art. 28 GDPR get the answer that VectoBeat is responsible itself. Only if an Enterprise contract hands over data on somebody's behalf is such a contract needed, and a lawyer should write it.

## 3. Rights of people

| Right | Where | Code |
| --- | --- | --- |
| Information and copy (Art. 15, 20) | Account, Privacy: PDF and JSON | `app/api/account/export`, `lib/account-export-json.ts` |
| Deletion (Art. 17) | Account, Privacy | `lib/account-deletion.ts`, in Discord `/privacy stats delete` |
| Take back consent (Art. 7(3)) | banner link on every page, Account, `/privacy` in Discord | `components/cookie-banner.tsx` |
| Objection (Art. 21) | mail to privacy@uplytech.de, answered within a month | |

Every new table with a `discord_id` has to be in the deletion and in the export. `tests/account-export-json.test.ts` compares the export with the database schema.

## 4. Nothing without consent

Only page statistics need consent, and nothing of them runs before it. All other entries on the device are needed for what the person asked for (§ 25(2) no. 2 TDDDG) and are listed in section 12 of the policy.

## 5. Before something new goes online

1. Which data, what for, on which basis, for how long? Add a line to the register above.
2. Add the period to `RETENTION` and the policy, in German and English.
3. Add the table to deletion and export.
4. A new company that receives data: add it to section 2 above and to section 15 of the policy, contract first.
5. Raise `LEGAL_UPDATED` in `frontend/lib/legal/company.ts`.

## 6. For the lawyer and the tax adviser

- [ ] Legal form, VAT note and business number: open as `[[OFFEN: …]]` in `company.ts` until the business is registered
- [ ] Terms, limits of liability and the notice about cancelling, in German and English
- [ ] Order button, withdrawal and the way back out of a contract (§§ 312j, 312k, 356 and 356a BGB)
- [ ] Rewards for translators and points for Pro days: gifts or payment?
- [ ] Balance of interests for statistics without a name, for the shared administration and for taking over answers from Discord
- [ ] Music sources, above all YouTube (off by default), and the rights in demo music
- [ ] Contracts under Art. 28 GDPR with 24fire and, before it is switched on, Sentry
- [ ] Reports of a data breach within 72 hours (Art. 33 GDPR): who writes to the ULD?
