/** What the tests "settings" share. */
import test from "node:test"
import { forgetSnapshot } from "@/lib/settings"
import { applyDraft, readPage, saveDraft, takeOver } from "@/lib/settings/store"
import { TeamError } from "@/lib/team/errors"
import { createFakePrisma, type Row } from "../fake-prisma"

export const KIM = { discordId: "111111111111111111", name: "Kim" }
export const code = (wanted: string) => (error: unknown) => error instanceof TeamError && error.code === wanted

export const world = () => {
  const tables: Record<string, Row[]> = {}
  return { tables, db: createFakePrisma(tables, { settingRevision: { createdAt: new Date() } }) as Record<string, any> }
}

export const started = async (env: Record<string, string> = {}) => {
  const at = world()
  await takeOver(at.db, env)
  return at
}

export const page = async (db: Record<string, any>) => (await readPage(null, db))!
export const apply = async (db: Record<string, any>, now?: Date) => applyDraft(KIM, (await page(db)).stamp, db, now)

export const change = async (db: Record<string, any>, values: Record<string, string | null>, now?: Date) => {
  await saveDraft(KIM, Object.entries(values).map(([key, value]) => ({ key, value })), db)
  return apply(db, now)
}

test.afterEach(() => forgetSnapshot())
