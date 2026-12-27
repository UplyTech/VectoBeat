import { getPublicProfileBySlug, getUserPrivacy } from "../db"
import { remembered } from "../site-cache"
import { unlocksOf } from "./achievement-store"
import { readDesign } from "./profile"

type Shown = Extract<Awaited<ReturnType<typeof getPublicProfileBySlug>>, { discordId: string }>

/** A public profile with its design and achievements. Hidden ones are not kept, so that showing and hiding works at once. */
export const profilePage = remembered("profiles", "page", async (slug: string) => {
  const found = await getPublicProfileBySlug(slug)
  if (!found) return null
  if (!found.discordId) return { hidden: true as const }
  const profile = found as Shown
  const { discordId, ...shown } = profile
  const [design, unlocked, privacy] = await Promise.all([readDesign(discordId), unlocksOf("person", discordId), getUserPrivacy(discordId)])
  return { hidden: false as const, profile: shown, design, unlocked, inSearch: privacy.searchVisibility }
}, (page) => !page || page.hidden)
