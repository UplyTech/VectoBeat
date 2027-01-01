/** All routes, and those that act on a server or a person. */
import fs from "node:fs"
import path from "node:path"
import { ROUTE_FILE, type GuardSpec } from "../../route-handler-auth"
import { sourceOf } from "../../sources"

export const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const

// Anything that checks a caller: user session/key, guild access, service
// key, staff role, Stripe or Discord signature.
// Text pattern to discover routes that have some auth check (guild routes).
export const AUTH_CHECK_TEXT =
  /verifyRequestForUser|verifyControlPanelGuildAccess|authorizeRequest|matchesSecret|requireUser\(|requireStaff\(|requireTeam\(|webhooks\.constructEvent/

// The guards the per-handler inventory accepts (R7b-3): only these exports
// of these modules count, imported under any alias.
export const AUTH_CHECK: GuardSpec[] = [
  { module: "@/lib/auth", name: "verifyRequestForUser" },
  { module: "@/lib/route-guards", name: "requireUser" },
  { module: "@/lib/route-guards", name: "requireStaff" },
  { module: "@/lib/route-guards", name: "requireTeam" },
  { module: "@/lib/control-panel-auth", name: "verifyControlPanelGuildAccess" },
  { module: "@/lib/api-auth", name: "authorizeRequest" },
  { module: "@/lib/api-auth", name: "matchesSecret" },
  { module: "@/lib/stripe", name: "stripe.webhooks.constructEvent", throws: true },
  // Exception: Discord signs interactions with Ed25519; the route checks them with crypto.verify.
  { module: "crypto", name: "verify", onlyIn: ["app/api/discord/interactions/route.ts"] },
]

const ROOT = path.join(process.cwd(), "app", "api")

export const ALL_ROUTES = (fs.readdirSync(ROOT, { recursive: true }) as string[])
  .map((file) => "app/api/" + file.split(path.sep).join("/"))
  .filter((file) => ROUTE_FILE.test(file))
  .sort()

export const source = (file: string) => sourceOf(file)
export const ROUTES = ALL_ROUTES.filter((file) => /verifyRequestForUser|requireUser\(|requireTeam\(/.test(source(file)))

// A guildId taken from the request: query, path params or the JSON body.
const GUILD_FROM_REQUEST =
  /get\(\s*["'](guildId|guild_id|serverId)["']\s*\)|\b(body|payload|data|parsed|json|params|query|input|raw|updates)\??\.(guildId|guild_id)\b|\)\.guildId\b|\{[^}]*\bguildId\b[^}]*\}\s*=\s*(await\s+)?(body|payload|data|parsed|json|params|await\s+(req|request)\.json\(\)|await\s+params)/

// Routes that act on a guildId from the request and check callers somehow.
export const GUILD_ROUTES = ALL_ROUTES.filter((file) => GUILD_FROM_REQUEST.test(source(file)) && AUTH_CHECK_TEXT.test(source(file)))

const PAGES_ROOT = path.join(process.cwd(), "pages", "api")

export const PAGES_ROUTES = fs.existsSync(PAGES_ROOT)
  ? (fs.readdirSync(PAGES_ROOT, { recursive: true }) as string[])
      .map((file) => "pages/api/" + file.split(path.sep).join("/"))
      .filter((file) => /\.(ts|js)$/.test(file))
      .sort()
  : []
