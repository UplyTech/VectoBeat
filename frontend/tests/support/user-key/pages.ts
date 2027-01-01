/** Calls a route of the older kind. */
import { ATTACKER_KEY, ATTACKER, FOREIGN_GUILD } from "./shared"

// Minimal NextApiRequest/NextApiResponse pair for pages/api handlers.
export const callPagesHandler = async (file: string, method: string) => {
   
  const handler = (require("@/" + file.replace(/\.(ts|js)$/, "")) as { default: (req: unknown, res: unknown) => Promise<void> }).default
  let status = 200
  const res = {
    statusCode: 200,
    status(code: number) {
      status = code
      this.statusCode = code
      return this
    },
    json() {
      return this
    },
    setHeader() {
      return this
    },
    end() {
      return this
    },
    socket: {},
  }
  await handler(
    {
      method,
      headers: { authorization: `Bearer ${ATTACKER_KEY}`, cookie: `discord_user_id=${ATTACKER}` },
      query: { discordId: ATTACKER, guildId: FOREIGN_GUILD },
      body: { discordId: ATTACKER, guildId: FOREIGN_GUILD, settings: {} },
      cookies: { discord_user_id: ATTACKER },
    },
    res,
  )
  return status
}
