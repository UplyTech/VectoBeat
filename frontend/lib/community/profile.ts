import { callGuildAction } from "../bot-status"
import { changed } from "../site-cache"
import { checkPerson, unlocksOf } from "./achievement-store"
import { RECORDS, recordsFor, type RecordId } from "./achievements"
import { clean, community, orEmpty, type Db } from "./core"
import { saveMember } from "./members"
import { COLOURS, COVERS, DEFAULT_DESIGN, SECTIONS, SHELF_SIZE, type Design, type SectionId, type ShelfSong } from "./profile-words"

const one = <K extends string>(value: unknown, known: Record<K, unknown>, fallback: K): K => (typeof value === "string" && Object.hasOwn(known, value) ? (value as K) : fallback)

/** Keeps only what the page knows. `records` are the ones that the person may use. */
export const tidyDesign = (input: unknown, records: readonly RecordId[] = Object.keys(RECORDS) as RecordId[]): Design => {
  const given = (input && typeof input === "object" ? input : {}) as Record<string, unknown>
  const record = one(given.record, RECORDS, "black")
  const sections = Array.isArray(given.sections) ? [...new Set(given.sections)].filter((id): id is SectionId => typeof id === "string" && Object.hasOwn(SECTIONS, id)) : DEFAULT_DESIGN.sections
  const shelf = (Array.isArray(given.shelf) ? given.shelf : [])
    .map((song) => ({ title: clean((song as ShelfSong)?.title, 120), artist: clean((song as ShelfSong)?.artist, 120) }))
    .filter((song) => song.title)
    .slice(0, SHELF_SIZE)
  return { cover: one(given.cover, COVERS, "grooves"), colour: one(given.colour, COLOURS, "orange"), record: records.includes(record) ? record : "black", sections, shelf }
}

export const readDesign = async (discordId: string, db: Db = community()): Promise<Design> => tidyDesign(await db.profileDesign.findUnique({ where: { discordId } }))

/** Records of the person and of the servers they are on. */
export const ownRecords = async (discordId: string, guildIds: string[], db: Db = community()): Promise<RecordId[]> => {
  const servers = guildIds.length ? await db.achievementUnlock.findMany({ where: { subject: "server", subjectId: { in: guildIds } } }) : []
  return recordsFor([...(await unlocksOf("person", discordId, db)), ...servers.map((row: { achievement: string; level: number }) => ({ id: row.achievement, level: row.level }))])
}

export const saveDesign = async (discordId: string, input: unknown, guildIds: string[], db: Db = community()): Promise<Design> => {
  const design = tidyDesign(input, await ownRecords(discordId, guildIds, db))
  await db.profileDesign.upsert({ where: { discordId }, update: design, create: { discordId, ...design } })
  changed("profiles")
  void orEmpty(checkPerson(discordId, db), null)
  return design
}

/** The one question after the first sign-in. Until it is answered the profile stays hidden (Art. 25 GDPR). */
export const chooseProfile = async (discordId: string, show: boolean, save: (_id: string, _data: { profilePublic: boolean }) => Promise<unknown>, db: Db = community()) => {
  await save(discordId, { profilePublic: show })
  await saveMember(discordId, { profileChoiceAt: new Date() }, db)
}

/** Favourite songs from the bot, to pick from for the shelf. */
export const favorites = async (discordId: string, call: typeof callGuildAction = callGuildAction): Promise<ShelfSong[] | null> => {
  const { status, body } = await call("0", "my-favorites", { actorId: discordId })
  if (status !== 200 || !Array.isArray(body.result)) return null
  return (body.result as ShelfSong[]).map((song) => ({ title: clean(song.title, 120), artist: clean(song.artist, 120) })).filter((song) => song.title)
}
