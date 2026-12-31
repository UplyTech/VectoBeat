import { cookies, headers } from "next/headers"
import type { NextRequest } from "next/server"
import { verifyRequestForUser } from "../auth"
import type { StoredUserProfile } from "../db"
import { community, orEmpty } from "./core"
import { rightsOf, type Rights } from "./members"

export type Viewer = Rights & { id: string; name: string; user: StoredUserProfile | null }

/** The signed-in person behind a page, checked like in the routes. Null for guests. */
export const getViewer = async (): Promise<Viewer | null> => {
  const jar = await cookies()
  const id = jar.get("discord_user_id")?.value || jar.get("discord_id")?.value
  if (!id) return null
  const auth = await verifyRequestForUser({ headers: await headers(), cookies: jar } as unknown as NextRequest, id)
  if (!auth.valid) return null
  const rights = await orEmpty((async () => rightsOf(id, community()))(), null)
  return rights && { ...rights, id, name: auth.user?.displayName || auth.user?.username || "", user: auth.user }
}
