/** What the tests "community-rewards" share. */
import { createFakePrisma, type Row } from "../fake-prisma"
import { CommunityError } from "../../lib/community/core"

export const A = "1000000001"
export const B = "1000000002"
export const GUILD = "2000000001"
export const code = (wanted: string) => (error: unknown) => error instanceof CommunityError && error.code === wanted
export const allowed = async () => ({ member: {}, staff: false, helper: false, role: "member" }) as never
export const world = (all: Record<string, Row[]> = {}) => ({ all, db: createFakePrisma(all, { idea: { status: "open", visibility: "public", votes: 0, createdAt: new Date() }, weeklyPlaylist: { visibility: "public", votes: 0 } }) })
