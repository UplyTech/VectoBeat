import { listPublicProfileSlugs } from "./db"
import { remembered } from "./site-cache"

/** What the public pages read, kept until it changes. See lib/site-cache.ts, for the blog lib/blog/public.ts. */
export const publicProfiles = remembered("profiles", "slugs", listPublicProfileSlugs)
