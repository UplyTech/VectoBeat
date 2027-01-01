/** What the panel needs to know about a person. */
export const personOf = (session: any, id: string) => {
  const seen = new Date(session.createdAt || session.lastSeen || Date.now())
  return {
    id,
    email: session.email,
    phone: session.phone,
    role: session.role,
    discordUsername: session.displayName || session.username,
    avatar: session.avatarUrl || session.avatar,
    joinedDate: (isNaN(seen.getTime()) ? new Date() : seen).toISOString(),
  }
}
