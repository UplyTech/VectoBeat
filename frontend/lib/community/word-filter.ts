import { clean, CommunityError, community, isDuplicate, type Db } from "./core"

const LOOKALIKES: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", $: "s" }

/** Lower case, without accents, and with 0 for o and the like undone. */
export const plain = (value: string) =>
  value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f\u200b-\u200f]/g, "").replace(/[013457@$]/g, (sign) => LOOKALIKES[sign]).replace(/\s+/g, " ")

/** The first word of the list that stands in the text as a word of its own. Entries with a dot or slash are found anywhere. */
export const findWord = (text: string, words: string[]): string | null => {
  const given = plain(text)
  return (
    words.find((word) => {
      const wanted = plain(word).trim()
      if (!wanted) return false
      if (/[./]/.test(wanted)) return given.includes(wanted)
      return new RegExp(`(?<![\\p{L}\\p{N}])${wanted.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}])`, "u").test(given)
    }) ?? null
  )
}

export const listWords = async (db: Db = community()): Promise<string[]> =>
  (await db.filterWord.findMany({ orderBy: { word: "asc" } })).map((row: { word: string }) => row.word)

/** "public", or "held" if a word of the list is in one of the texts. Then somebody of the team looks at it first. */
export const visibilityFor = async (texts: string[], db: Db = community()) => (findWord(texts.join("\n"), await listWords(db)) ? "held" : "public")

export const addWord = async (value: unknown, db: Db = community()) => {
  const word = clean(value, 80).toLowerCase()
  if (word.length < 3) throw new CommunityError("word_too_short")
  try {
    await db.filterWord.create({ data: { word } })
  } catch (error) {
    if (!isDuplicate(error)) throw error
  }
}

export const removeWord = async (value: unknown, db: Db = community()) => void (await db.filterWord.deleteMany({ where: { word: clean(value, 80) } }))
