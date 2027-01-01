import { createHash, createHmac, timingSafeEqual } from "node:crypto"

/**
 * The picture that appears when somebody shares a link. Each page gets its own: its title
 * and an object that fits it. The address is signed, otherwise anybody could put words of
 * their own on a picture from our domain.
 */
export const SHARE_OBJECTS = ["skull", "happy", "search", "record", "headphones", "bubble", "cassette", "code", "gamepad", "lamp", "lock", "server", "badge"] as const
export type ShareObject = (typeof SHARE_OBJECTS)[number]
export type SharePicture = { title: string; object: ShareObject; ground: "violet" | "orange" }

/** Beginning of the address, the first match counts. */
const OBJECTS: Array<[string, ShareObject]> = [
  ["/use-cases/gaming", "gamepad"], ["/use-cases/study", "lamp"], ["/use-cases", "headphones"], ["/guide", "lamp"], ["/commands", "bubble"], ["/pricing", "badge"], ["/plan-notice", "badge"],
  ["/achievements", "badge"], ["/ranking", "badge"], ["/reviews", "happy"], ["/profile", "record"], ["/playlist", "cassette"], ["/events", "cassette"], ["/ideas", "bubble"], ["/forum", "bubble"],
  ["/blog", "headphones"], ["/newsletter", "bubble"], ["/developer", "code"], ["/translate", "bubble"], ["/permissions", "lock"], ["/security-patches", "lock"], ["/privacy", "lock"], ["/terms", "lock"],
  ["/status", "server"], ["/stats", "server"], ["/enterprise", "server"], ["/licence", "server"], ["/compare", "search"], ["/support-desk", "search"], ["/contact", "bubble"], ["/features", "record"], ["/s/", "record"], ["/test", "happy"],
]

export const shareObject = (path: string): ShareObject => OBJECTS.find(([start]) => path.startsWith(start))?.[1] ?? "skull"
/** Neighbouring pages do not look the same, the same page always does. */
export const shareGround = (path: string): SharePicture["ground"] => (createHash("sha256").update(path).digest()[0] % 2 ? "orange" : "violet")

const secret = () => process.env.SHARE_PICTURE_SECRET || process.env.DATA_ENCRYPTION_KEY || ""
const sign = (words: string) => createHmac("sha256", `share-picture:${secret()}`).update(words).digest("base64url").slice(0, 22)

const LONGEST = 110
const shorten = (title: string) => {
  // "Pricing | VectoBeat, the Discord music bot": the name stands on the picture anyway.
  const clean = title.replace(/\s*\|\s*VectoBeat.*$/i, "").replace(/^VectoBeat\s*\|\s*/i, "").trim()
  return clean.length > LONGEST ? `${clean.slice(0, LONGEST - 1).trimEnd()}…` : clean
}

export const sharePictureUrl = (path: string, title: string) => {
  const words = shorten(title)
  const [object, ground] = [shareObject(path), shareGround(path)]
  return `/api/share-picture?${new URLSearchParams({ t: words, o: object, g: ground, s: sign(`${words}\n${object}\n${ground}`) })}`
}

/** Null for an address that did not come from us. */
export const readSharePicture = (query: URLSearchParams): SharePicture | null => {
  const [title, object, ground, signature] = ["t", "o", "g", "s"].map((name) => query.get(name) ?? "")
  const expected = Buffer.from(sign(`${title}\n${object}\n${ground}`))
  const given = Buffer.from(signature)
  if (!secret() || given.length !== expected.length || !timingSafeEqual(given, expected)) return null
  return { title, object: object as ShareObject, ground: ground as SharePicture["ground"] }
}
