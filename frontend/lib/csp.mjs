// Single source for the Content-Security-Policy. next.config.mjs sends it as a
// header on every path; lib/security.ts reuses it so no second, diverging
// policy exists.
//
// 'unsafe-inline' stays in script-src on purpose: a nonce-based policy needs
// every page to be rendered per request (Next.js CSP guide, "Static vs Dynamic
// Rendering with CSP"), which would end static prerendering and CDN caching.

const DISCORD_IMAGE_HOSTS = [
  "https://cdn.discordapp.com",
  "https://media.discordapp.net",
  "https://images.discordapp.net",
]

// Song covers in the Control Panel come straight from the music services.
const ARTWORK_HOSTS = [
  "https://i.ytimg.com",
  "https://i1.sndcdn.com",
  "https://i.scdn.co",
  "https://f4.bcbits.com",
  "https://static-cdn.jtvnw.net",
  "https://i.vimeocdn.com",
  "https://cdn-images.dzcdn.net",
]

const PRODUCTION_CONNECT = [
  "https://discord.com",
  "https://api.stripe.com",
  "https://checkout.stripe.com",
  "https://m.stripe.network",
  "https://vectobeat.uplytech.de",
  "https://bot.vectobeat.uplytech.de",
  "wss://vectobeat.uplytech.de",
  "wss://bot.vectobeat.uplytech.de",
]

// Direct server address and local sockets: development only.
const DEVELOPMENT_CONNECT = [
  "https://45.84.196.19",
  "http://45.84.196.19",
  "https://45.84.196.19:3060",
  "http://45.84.196.19:3060",
  "wss://45.84.196.19",
  "wss://45.84.196.19:3060",
  "ws://45.84.196.19",
  "ws://45.84.196.19:3060",
  "ws://localhost:*",
  "ws://127.0.0.1:*",
  "http://localhost:*",
  "http://127.0.0.1:*",
]

const splitList = (value) =>
  String(value || "")
    .split(/[\s,]+/)
    .map((entry) => entry.trim())
    // Only plain https origins may be added through the environment.
    .filter((entry) => /^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(entry))

/**
 * @param {Record<string, string | undefined>} [env]
 * @returns {string}
 */
export const buildContentSecurityPolicy = (env = process.env) => {
  const isProduction = env.NODE_ENV === "production"
  // React needs eval() for its debugging features in development only.
  const devScriptEval = env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""
  const imgSources = ["'self'", "data:", "blob:", ...DISCORD_IMAGE_HOSTS, ...ARTWORK_HOSTS, ...splitList(env.CSP_IMG_SOURCES)]
  const connectSources = ["'self'", ...PRODUCTION_CONNECT, ...(isProduction ? [] : DEVELOPMENT_CONNECT)]

  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${devScriptEval} https://js.stripe.com https://m.stripe.network`,
    "script-src-elem 'self' 'unsafe-inline' https://js.stripe.com https://m.stripe.network",
    "style-src 'self' 'unsafe-inline'",
    `img-src ${imgSources.join(" ")}`,
    "font-src 'self' data:",
    `connect-src ${connectSources.join(" ")}`,
    "frame-src 'self' https://js.stripe.com https://checkout.stripe.com",
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    // Forms post to the site itself; Stripe Checkout is reached by a script
    // redirect to session.url, not by a form submission.
    "form-action 'self'",
    "frame-ancestors 'self'",
  ].join("; ")
}
