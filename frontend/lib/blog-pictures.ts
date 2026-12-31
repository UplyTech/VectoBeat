import path from "node:path"

/**
 * Pictures of the blog, uploaded in the team area. They stand outside `public/`: `next start` only
 * serves files from there that existed when it started. In Docker the folder is a volume.
 */
export const blogPictureFolder = () => path.resolve(process.env.BLOG_UPLOAD_DIR || path.join(process.cwd(), "uploads", "blog"))

// A Map, not an object literal: "constructor" or "__proto__" must not count as a known type.
export const PICTURE_TYPES = new Map<string, string>([
  ["image/jpeg", ".jpg"],
  ["image/png", ".png"],
  ["image/webp", ".webp"],
  ["image/gif", ".gif"],
])
const TYPE_BY_ENDING = new Map([...PICTURE_TYPES].map(([type, ending]) => [ending, type]))

/** Only names that the upload has given: a UUID and one of the four endings. */
export const pictureFile = (name: string) => {
  const ending = /^[0-9a-f-]{36}(\.(?:jpg|png|webp|gif))$/.exec(name)?.[1]
  return ending ? { path: path.join(blogPictureFolder(), name), type: TYPE_BY_ENDING.get(ending)! } : null
}
