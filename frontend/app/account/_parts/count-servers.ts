/** How many servers somebody is on, manages and has the bot on. */
export const countServers = (session: any) => {
  const memberOf: any[] = Array.isArray(session.membershipGuilds) ? session.membershipGuilds : Array.isArray(session.guilds) ? session.guilds : []
  const manages: any[] = Array.isArray(session.adminGuilds) ? session.adminGuilds : memberOf.filter((guild) => guild.isAdmin)
  return {
    membershipCount: session.membershipCount ?? memberOf.length,
    adminGuildCount: session.adminGuildCount ?? manages.length,
    botGuildCount: session.botGuildCount ?? manages.filter((guild) => guild.hasBot).length,
  }
}
