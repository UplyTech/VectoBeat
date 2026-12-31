import { revalidateTag, unstable_cache } from "next/cache"

/**
 * What the public pages read again and again, kept until it changes.
 *
 * Reading:  export const posts = remembered("blog", "posts", loadPosts)
 * Changing: changed("blog") in the function that writes to the database
 *
 * What is playing, the queue, sign-in, rights and payment never go through here.
 */
export type Subject = "blog" | "forum" | "ideas" | "reviews" | "numbers" | "profiles" | "community"

/** Seconds after which an entry is read again even without a change. Articles can be scheduled, so they come sooner. */
const LONGEST: Record<Subject, number> = { blog: 600, forum: 3600, ideas: 3600, reviews: 3600, numbers: 3600, profiles: 3600, community: 3600 }

/** Jobs change things outside of a request, where Next.js cannot clear anything. They note the time here, and it is part of the key. */
const noted = ((globalThis as { siteCacheNoted?: Partial<Record<Subject, number>> }).siteCacheNoted ??= {})

const isNothing = (value: unknown) => value == null || (Array.isArray(value) && value.length === 0)

class NotKept extends Error {
  constructor(readonly value: unknown) {
    super("empty result")
  }
}

/**
 * Empty results are not kept: the read functions answer with nothing when the
 * database is away, and that must not stay on the page for an hour.
 */
export const remembered = <A extends unknown[], R>(subject: Subject, name: string, load: (...args: A) => Promise<R>, isEmpty: (value: R) => boolean = isNothing) => {
  const kept = unstable_cache(
    async (_noted: number, ...args: A) => {
      const value = await load(...args)
      if (isEmpty(value)) throw new NotKept(value)
      return value
    },
    [subject, name],
    { tags: [subject], revalidate: LONGEST[subject] },
  )
  return async (...args: A): Promise<R> => {
    try {
      return await kept(noted[subject] ?? 0, ...args)
    } catch (error) {
      if (error instanceof NotKept) return error.value as R
      // Outside a request (jobs, tests) there is no store to ask.
      if (error instanceof Error && /incrementalCache missing/.test(error.message)) return load(...args)
      throw error
    }
  }
}

/** Call after writing. The next visitor sees the new state, everybody after that the kept one. */
export const changed = (...subjects: Subject[]) => {
  for (const subject of subjects) {
    try {
      revalidateTag(subject, { expire: 0 })
    } catch {
      noted[subject] = Date.now()
    }
  }
}
