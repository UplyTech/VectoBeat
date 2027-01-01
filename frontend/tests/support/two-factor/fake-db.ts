/** A small database in memory. */

// ---------------------------------------------------------------- fake Prisma
type Row = Record<string, any>

export const tables: Record<string, Row[]> = { userSession: [], userSecurity: [], userBackupCode: [], automationAction: [], userContact: [] }

const matches = (row: Row, where: Row = {}): boolean =>
  Object.entries(where).every(([key, condition]) => {
    if (key === "OR") return (condition as Row[]).some((entry) => matches(row, entry))
    if (key === "user_sessions_discord_id_session_hash_key") return matches(row, condition)
    if (condition !== null && typeof condition === "object" && !(condition instanceof Date)) {
      const value = row[key]
      if ("lt" in condition) return value !== null && value !== undefined && value < condition.lt
      if ("lte" in condition) return value !== null && value !== undefined && value <= condition.lte
      if ("gt" in condition) return value !== null && value !== undefined && value > condition.gt
      if ("not" in condition) return value !== condition.not
      return false
    }
    return (row[key] ?? null) === condition
  })

const applyData = (row: Row, data: Row) => {
  for (const [key, value] of Object.entries(data)) {
    if (value === undefined) continue
    if (value !== null && typeof value === "object" && "increment" in value) row[key] = (row[key] ?? 0) + value.increment
    else row[key] = value
  }
  return row
}

const model = (name: string, defaults: Row) => ({
  findUnique: async ({ where }: Row) => tables[name].find((row) => matches(row, where)) ?? null,
  findFirst: async ({ where }: Row) => tables[name].find((row) => matches(row, where)) ?? null,
  findMany: async ({ where }: Row = {}) => tables[name].filter((row) => matches(row, where)),
  count: async ({ where }: Row = {}) => tables[name].filter((row) => matches(row, where)).length,
  create: async ({ data }: Row) => {
    const row = applyData({ id: `${name}-${tables[name].length + 1}`, ...defaults }, data)
    tables[name].push(row)
    return row
  },
  update: async ({ where, data }: Row) => {
    const row = tables[name].find((entry) => matches(entry, where))
    // Like Prisma: P2025 when no record matches, and a copy of the record.
    if (!row) throw Object.assign(new Error(`${name}.update: no row`), { code: "P2025" })
    return { ...applyData(row, data) }
  },
  updateMany: async ({ where, data }: Row) => {
    const rows = tables[name].filter((row) => matches(row, where))
    rows.forEach((row) => applyData(row, data))
    return { count: rows.length }
  },
  deleteMany: async ({ where }: Row = {}) => {
    const before = tables[name].length
    tables[name] = tables[name].filter((row) => !matches(row, where))
    return { count: before - tables[name].length }
  },
  upsert: async ({ where, update, create }: Row) => {
    const row = tables[name].find((entry) => matches(entry, where))
    if (row) return applyData(row, update)
    const created = applyData({ ...defaults }, create)
    tables[name].push(created)
    return created
  },
})

export const fakePrisma = {
  userSession: model("userSession", { revokedAt: null, twoFactorPending: false, twoFactorFailedAttempts: 0, lastActive: new Date() }),
  userSecurity: model("userSecurity", {
    twoFactorEnabled: false,
    twoFactorSecret: null,
    loginAlerts: true,
    twoFactorFailedAttempts: 0,
    twoFactorConsecutiveFailures: 0,
    twoFactorLockedUntil: null,
    twoFactorLastStep: null,
    lastPasswordChange: null,
  }),
  userBackupCode: model("userBackupCode", {}),
  // Audit entries (R7-4) and the owner's contact for alerts.
  automationAction: model("automationAction", {}),
  userContact: model("userContact", {}),
  // Interactive transaction: the stand-in runs the callback on itself.
  $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(fakePrisma),
} as Record<string, any>
