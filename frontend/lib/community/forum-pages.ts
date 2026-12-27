import { listForumCategories } from "../db"
import { remembered } from "../site-cache"
import { listThreads, readThread } from "./forum"

/** What everybody sees of the forum, kept until somebody writes. */
export const forumTopics = remembered("forum", "topics", listForumCategories)
export const forumThreads = remembered("forum", "threads", (filter: { slug?: string; page?: number; limit?: number }) => listThreads(filter))
const publicThread = remembered("forum", "thread", (id: string) => readThread(id, null))

/** Guests get the kept page. Who is signed in may see own texts that wait for a check, so that is read fresh. */
export const threadFor = (id: string, viewer: { id: string; helper: boolean } | null) => (viewer ? readThread(id, viewer) : publicThread(id))
