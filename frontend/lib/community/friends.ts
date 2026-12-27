import { checkPerson } from "./achievement-store"
import { clean, community, CommunityError, isDuplicate, orEmpty, type Db } from "./core"

export type Friend = { handle: string; name: string; state: "friend" | "asked" | "asks"; /** The profile can be opened. */ open: boolean }

const pair = (one: string, other: string) => (one < other ? { personA: one, personB: other } : { personA: other, personB: one })

const idOf = async (handle: unknown, db: Db): Promise<string> => {
  const row = await db.userProfileSetting.findUnique({ where: { handle: clean(handle, 64).replace(/^@/, "").toLowerCase() } })
  // Only people with a public profile can be found. Otherwise this would tell who has an account.
  const open = row && (await db.userPrivacy.findUnique({ where: { discordId: row.discordId } }))?.profilePublic
  if (!open) throw new CommunityError("person_missing", 404)
  return row.discordId
}

export const friendIds = async (discordId: string, db: Db = community()): Promise<string[]> =>
  (await db.friendship.findMany({ where: { OR: [{ personA: discordId }, { personB: discordId }], acceptedAt: { not: null } } })).map((row: { personA: string; personB: string }) => (row.personA === discordId ? row.personB : row.personA))

export const listFriends = async (discordId: string, db: Db = community()): Promise<Friend[]> => {
  const rows: Array<{ personA: string; personB: string; askedBy: string; acceptedAt: Date | null }> = await db.friendship.findMany({ where: { OR: [{ personA: discordId }, { personB: discordId }] }, orderBy: { createdAt: "desc" } })
  const other = (row: (typeof rows)[number]) => (row.personA === discordId ? row.personB : row.personA)
  const ids = rows.map(other)
  const [settings, profiles, open] = await Promise.all([db.userProfileSetting.findMany({ where: { discordId: { in: ids } } }), db.userProfile.findMany({ where: { discordId: { in: ids } }, select: { discordId: true, displayName: true, username: true } }), db.userPrivacy.findMany({ where: { discordId: { in: ids }, profilePublic: true } })])
  return rows.flatMap((row) => {
    const setting = settings.find((entry: { discordId: string }) => entry.discordId === other(row))
    const profile = profiles.find((entry: { discordId: string }) => entry.discordId === other(row))
    if (!setting) return []
    return [{ handle: setting.handle, name: setting.profileName || profile?.displayName || profile?.username || setting.handle, state: row.acceptedAt ? "friend" as const : row.askedBy === discordId ? "asked" as const : "asks" as const, open: open.some((entry: { discordId: string }) => entry.discordId === other(row)) }]
  })
}

/** Asks somebody, or agrees if they have asked first. */
export const befriend = async (discordId: string, handle: unknown, db: Db = community()) => {
  const other = await idOf(handle, db).catch(async (error) => {
    // Somebody who has asked you may have a hidden profile. Agreeing works all the same.
    const row = await db.userProfileSetting.findUnique({ where: { handle: clean(handle, 64) } })
    if (row && (await db.friendship.findFirst({ where: pair(discordId, row.discordId) }))) return row.discordId as string
    throw error
  })
  if (other === discordId) throw new CommunityError("that_is_you")
  const known = await db.friendship.findFirst({ where: pair(discordId, other) })
  if (known?.acceptedAt || known?.askedBy === discordId) return
  if (known) {
    await db.friendship.updateMany({ where: pair(discordId, other), data: { acceptedAt: new Date() } })
    for (const person of [discordId, other]) void orEmpty(checkPerson(person, db), null)
    return
  }
  try {
    await db.friendship.create({ data: { ...pair(discordId, other), askedBy: discordId } })
  } catch (error) {
    if (!isDuplicate(error)) throw error
  }
}

/** Ends a friendship, takes a question back or turns it down. The other person is not told. */
export const unfriend = async (discordId: string, handle: unknown, db: Db = community()) => {
  const row = await db.userProfileSetting.findUnique({ where: { handle: clean(handle, 64) } })
  if (row) await db.friendship.deleteMany({ where: pair(discordId, row.discordId) })
}
