import type { Db } from "../community/core"

/** For the data export: which services and devices are connected. The keys themselves are secrets and stay out. */
export const exportConnections = async (discordId: string, db: Db) => {
  const secrets = { payload: true, iv: true, tag: true }
  const [own, servers, pushDevices]: Db[][] = await Promise.all([
    db.userConnection.findMany({ where: { discordId }, omit: secrets }),
    db.serverConnection.findMany({ where: { createdBy: discordId }, omit: { ...secrets, lookupHash: true } }),
    db.pushDevice.findMany({ where: { discordId }, omit: { ...secrets, endpointHash: true } }),
  ])
  return { services: [...own, ...servers], pushDevices }
}
