import type { SceneId } from "@/components/blog/scenes"
import type { Words } from "@/lib/i18n/translate"
import type { MembershipTier } from "@/lib/memberships"

export type FunctionGroup = "listen" | "evenings" | "rules" | "team" | "build"

/** What a person writes in Discord, and what the bot answers. */
export type Line = { who: string; says?: Words; command?: string } | { bot: Words; body?: Words }

/** One page per function under /features/<slug>. */
export type FunctionPage = {
  slug: string
  group: FunctionGroup
  scene: SceneId
  /** Picture of the product: public/shots/blog/<shot>.webp and <shot>-de.webp */
  shot?: string
  /** Name in menus and on tiles */
  name: Words
  /** Heading of the page, a full short sentence */
  title: Words
  /** One line for the tile */
  tile: Words
  intro: Words
  /** Lowest plan in which it works, and what differs between plans */
  plan: MembershipTier
  planNote?: Words
  steps: Array<{ title: Words; body: Words; command?: string }>
  talk?: Line[]
  details: Array<{ title: Words; body: Words }>
  questions: Array<{ q: Words; a: Words }>
  /** Blog articles that go deeper */
  articles: string[]
  next: string[]
}
