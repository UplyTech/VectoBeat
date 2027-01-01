/** Routes that are open on purpose, with the reason. */

// Public reads: personalised only for a verified caller, otherwise the same
// for everyone.
export const PUBLIC_GETS = new Set([
  "app/api/blog/route.ts",
  "app/api/blog/[id]/comments/route.ts",
  "app/api/blog/[id]/reactions/route.ts",
  "app/api/forum/threads/route.ts",
  "app/api/metrics/route.ts",
  "app/api/bot/metrics/route.ts",
  "app/api/verify-session/route.ts",
  "app/api/reviews/route.ts",
  "app/api/translate/route.ts",
])

// Public writes that only use a verified caller's data; a foreign discordId
// gets the anonymous flow. Covered by the named test file.
export const PUBLIC_WRITES: Record<string, string> = {
  "app/api/donate/route.ts": "public donation checkout; saved address only for the verified owner (stripe-routes-auth.test.ts)",
  "app/api/auth/sso/route.ts": "not built yet: answers 501 without reading the request",
}

// app/api routes without any of those checks, each with the reason it is
// public. A new route without a check fails the inventory test below.
export const PUBLIC_ROUTES: Record<string, string> = {
  "app/api/auth/discord/login/route.ts": "starts the Discord OAuth login",
  "app/api/auth/discord/callback/route.ts": "OAuth callback, verified by Discord's code exchange and state",
  "app/api/auth/discord/logout/route.ts": "ends the caller's own session (cookie)",
  "app/api/logout/route.ts": "ends the caller's own session (cookie)",
  "app/api/blog/[id]/view/route.ts": "anonymous view counter for public blog posts",
  "app/api/blog/latest/route.ts": "public: address and title of the newest published article",
  "app/api/commands/route.ts": "public bot command list",
  "app/api/contact/route.ts": "public contact form",
  "app/api/contract-cancellation/route.ts": "§ 312k BGB cancellation button must work without sign-in; writes only the caller's declaration, reads no account data, 5 per IP in 10 minutes",
  "app/api/contract-cancellation/confirm/route.ts": "own check: one-time token from the cancellation mail (SHA-256 stored, 7 days, used once); same-origin JSON POST only",
  "app/api/discord/widget/route.ts": "public online/member counts of the community Discord, fetched server-side so browsers do not contact Discord",
  "app/api/newsletter/subscribe/route.ts": "public newsletter sign-up; only sends the double opt-in mail",
  "app/api/newsletter/confirm/route.ts": "own check: confirmation token from the double opt-in mail (SHA-256 stored, 30-day limit)",
  "app/api/newsletter/unsubscribe/route.ts": "own check: personal unsubscribe token from the newsletter link (RFC 8058 one-click)",
  "app/api/plan-notice/confirm/route.ts": "own check: confirmation token from the double opt-in mail (SHA-256 stored, 30-day limit)",
  "app/api/plan-notice/unsubscribe/route.ts": "own check: personal unsubscribe token from the mail (RFC 8058 one-click); deletes only that entry",
  "app/api/community/mails/route.ts": "own check: personal token from a community mail (RFC 8058 one-click); switches off that one kind of mail",
  "app/api/forum/search/route.ts": "public search in solved forum threads",
  "app/api/metrics/track/route.ts": "anonymous page-view tracking",
  "app/api/profile/[slug]/route.ts": "public profiles; private ones answer 403",
  "app/api/profile/[slug]/avatar/route.ts": "avatar of a public profile, fetched by the server from cdn.discordapp.com only; private ones answer 404",
  "app/api/security/headers/route.ts": "public description of the site's security headers",
  "app/api/security/patches/route.ts": "public security changelog",
  "app/api/legal/[document]/route.ts": "legal texts of the website as PDF",
  "app/api/share-picture/route.tsx": "picture for shared links; draws only words this site has signed (HMAC), everything else answers 404",
  "app/api/server-settings/route.ts": "static pointer to the real endpoints, no data",
  "app/api/central/v1/[...path]/route.ts": "own check in lib/uplytech/central.ts: ES256 pass for one request and a right per address, 404 while it is off (uplytech-assertion.test.ts, uplytech-central.test.ts)",
  "app/api/webhooks/uplytech/route.ts": "own check in lib/uplytech/webhook.ts: HMAC over time and body, 404 without a secret (uplytech-plans.test.ts)",
  "app/api/external/queue/route.ts": "own check: per-guild API token, SHA-256 compared against the guild's apiTokens",
}

// Single handlers without a check in files whose other handlers are checked.
export const PUBLIC_HANDLERS: Record<string, string> = {
  "app/api/i18n/[language]/route.ts GET": "texts of the website in one language, as a script for every visitor; no personal data",
  "app/api/overlay/[secret]/route.ts GET": "overlay for a stream: the 192-bit secret in the address is the permission, answers only title, artist and cover (connections.test.ts)",
  "app/api/reviews/route.ts GET": "public list of reviews that staff have approved",
  "app/api/status-summary/route.ts GET": "public: whether the bot runs and how fast it answers, no per-guild data",
  "app/api/blog/route.ts GET": "public list of published blog posts",
  "app/api/blog/[id]/comments/route.ts GET": "public comments of a blog post",
  "app/api/bot/usage/route.ts GET": "public usage totals (stream, command and incident counters), no per-guild data",
  "app/api/auth/sso/route.ts POST": "SAML ACS stub, answers 501 without reading the request",
  "app/api/discord/interactions/route.ts GET": "health answer {ok:true} for Discord's endpoint check, no data",
  "app/api/subscriptions/route.ts POST": "constant 405 answer (subscriptions come from the Stripe checkout), reads nothing",
  // Public handlers that check a caller only to personalise (R7b-3: the
  // check does not end the handler, so it is not an access check).
  "app/api/blog/[id]/route.ts GET": "public published post; a staff caller also sees scheduled posts",
  "app/api/blog/[id]/reactions/route.ts GET": "public reaction counts; a verified caller also gets their own reaction",
  "app/api/forum/threads/route.ts GET": "public forum threads",
  "app/api/donate/route.ts POST": "public donation checkout; a verified caller gets their saved billing name and address",
}

// Guild routes where a 2xx for a foreign guild is correct, with the reason.
export const GUILD_ROUTE_EXCEPTIONS: Record<string, string> = {}

// pages/api handlers without their own check, with the reason.
export const PUBLIC_PAGES: Record<string, string> = {
  "pages/api/socket.ts": "attaches the Socket.IO server; each socket is checked on connect and per room",
  "pages/api/init-socket.ts": "re-export of pages/api/socket.ts",
}
