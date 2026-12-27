import { getBlogPostByIdentifier, getBlogPosts, listPublicProfileSlugs } from "./db"
import { remembered } from "./site-cache"

/** What the public pages read, kept until it changes. See lib/site-cache.ts. */
export const blogPosts = remembered("blog", "posts", () => getBlogPosts())
export const blogPost = remembered("blog", "post", (slug: string) => getBlogPostByIdentifier(slug))
export const publicProfiles = remembered("profiles", "slugs", listPublicProfileSlugs)
