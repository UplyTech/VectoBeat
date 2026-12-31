import { community, CommunityError, type Db } from "../community/core"
import { askUplytech, UplytechError, type ClientDeps } from "./client"
import { uplytech, type UplytechConfig } from "./config"

/**
 * Connecting the UplyTech account, only when somebody asks for it. The person has signed in
 * with Discord here, and UplyTech knows which of its accounts belongs to that Discord account.
 * Nothing is looked up before the click, and VectoBeat keeps its own sign-in.
 */
type Deps = { db?: Db; config?: UplytechConfig | null; client?: ClientDeps }
const configOf = (deps: Deps) => (deps.config === undefined ? uplytech() : deps.config)

export type LinkState = { offered: boolean; account: { name: string; since: string } | null; accountUrl: string | null }

export const linkState = async (discordId: string, deps: Deps = {}): Promise<LinkState> => {
  const config = configOf(deps)
  if (!config?.accountLink) return { offered: false, account: null, accountUrl: null }
  const row: Db | null = await (deps.db ?? community()).uplytechAccount.findUnique({ where: { discordId } })
  return { offered: true, account: row ? { name: row.name, since: new Date(row.linkedAt).toISOString() } : null, accountUrl: config.accountUrl }
}

export const connectAccount = async (discordId: string, deps: Deps = {}) => {
  const config = configOf(deps)
  if (!config?.accountLink) throw new CommunityError("not_found", 404)
  let found: any
  try {
    found = await askUplytech({ name: "account", path: `/api/v1/users/discord/${encodeURIComponent(discordId)}`, reads: true }, { ...deps.client, config })
  } catch (error) {
    if (error instanceof UplytechError && error.code === "not_found") throw new CommunityError("no_account", 404)
    throw new CommunityError("service_away", 502)
  }
  // Only an answer about exactly this person counts.
  const accountId = String(found?.user_id ?? "")
  if (String(found?.discord_id ?? "") !== discordId || !/^[\w.-]{1,64}$/.test(accountId)) throw new CommunityError("service_away", 502)
  const data = { accountId, name: String(found.username ?? "").trim().slice(0, 120) || accountId }
  await (deps.db ?? community()).uplytechAccount.upsert({ where: { discordId }, update: { ...data, linkedAt: new Date() }, create: { discordId, ...data } })
}

/** Works even when the connection has been switched off in the meantime. */
export const disconnectAccount = async (discordId: string, deps: Deps = {}) => void (await (deps.db ?? community()).uplytechAccount.deleteMany({ where: { discordId } }))
