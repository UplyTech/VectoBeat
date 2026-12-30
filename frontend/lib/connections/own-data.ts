import type { Db } from "../community/core"

/** For the data export: which services and devices are connected. The keys themselves are secrets and stay out. */
export const exportConnections = async (discordId: string, db: Db) => {
  const secrets = { payload: true, iv: true, tag: true }
  const [own, servers, pushDevices, uplytech]: Db[][] = await Promise.all([
    db.userConnection.findMany({ where: { discordId }, omit: secrets }),
    db.serverConnection.findMany({ where: { createdBy: discordId }, omit: { ...secrets, lookupHash: true } }),
    db.pushDevice.findMany({ where: { discordId }, omit: { ...secrets, endpointHash: true } }),
    db.uplytechAccount.findMany({ where: { discordId } }),
  ])
  return { services: [...own, ...servers], pushDevices, uplytech: uplytech.map((row) => ({ accountId: row.accountId, name: row.name, linkedAt: row.linkedAt })) }
}
