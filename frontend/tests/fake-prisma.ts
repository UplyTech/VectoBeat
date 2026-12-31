/**
 * In-memory stand-in for the Prisma client, enough for the queries in
 * lib/db.ts that the tests reach: equality, OR, lt/lte/gt/gte/not, `in`,
 * `increment`, findMany/findFirst/findUnique/count/create/createMany/update/updateMany/
 * upsert/deleteMany and an interactive $transaction. `update` throws a P2025
 * error when no record matches and returns a copy of the updated record.
 */
export type Row = Record<string, any>

export const matches = (row: Row, where: Row = {}): boolean =>
  Object.entries(where).every(([key, condition]) => {
    if (key === "OR") return (condition as Row[]).some((entry) => matches(row, entry))
    if (key === "AND") return (condition as Row[]).every((entry) => matches(row, entry))
    if (key === "NOT") return !matches(row, condition as Row)
    if (condition !== null && typeof condition === "object" && !(condition instanceof Date)) {
      const value = row[key]
      if (!("lt" in condition || "lte" in condition || "gt" in condition || "gte" in condition || "not" in condition || "in" in condition || "startsWith" in condition || "contains" in condition)) {
        // Compound unique key (e.g. user_sessions_discord_id_session_hash_key).
        return matches(row, condition)
      }
      if ("startsWith" in condition && !(typeof value === "string" && value.startsWith(condition.startsWith))) return false
      if ("contains" in condition && !(typeof value === "string" && value.toLowerCase().includes(String(condition.contains).toLowerCase()))) return false
      if ("in" in condition && !(condition.in as unknown[]).includes(value)) return false
      if ("lt" in condition && !(value !== null && value !== undefined && value < condition.lt)) return false
      if ("lte" in condition && !(value !== null && value !== undefined && value <= condition.lte)) return false
      if ("gt" in condition && !(value !== null && value !== undefined && value > condition.gt)) return false
      if ("gte" in condition && !(value !== null && value !== undefined && value >= condition.gte)) return false
      if ("not" in condition && (value ?? null) === condition.not) return false
      return true
    }
    const value = row[key] ?? null
    if (value instanceof Date && condition instanceof Date) return value.getTime() === condition.getTime()
    return value === condition
  })

const applyData = (row: Row, data: Row) => {
  for (const [key, value] of Object.entries(data)) {
    if (value === undefined) continue
    if (value !== null && typeof value === "object" && "increment" in value) row[key] = (row[key] ?? 0) + value.increment
    else row[key] = value
  }
  return row
}

export const createFakePrisma = (tables: Record<string, Row[]>, defaults: Record<string, Row> = {}) => {
  let counter = 0
  const model = (name: string) => {
    const rows = () => (tables[name] ??= [])
    return {
      findUnique: async ({ where }: Row) => rows().find((row) => matches(row, where)) ?? null,
      findFirst: async ({ where }: Row = {}) => rows().find((row) => matches(row, where)) ?? null,
      findMany: async ({ where, orderBy, skip = 0, take }: Row = {}) => {
        const found = rows().filter((row) => matches(row, where))
        const [field, direction] = Object.entries((Array.isArray(orderBy) ? orderBy[0] : orderBy) ?? {})[0] ?? []
        if (field) found.sort((a, b) => (a[field] < b[field] ? -1 : a[field] > b[field] ? 1 : 0) * (direction === "desc" ? -1 : 1))
        return take === undefined && !skip ? found : found.slice(skip, take === undefined ? undefined : skip + take)
      },
      count: async ({ where }: Row = {}) => rows().filter((row) => matches(row, where)).length,
      create: async ({ data }: Row) => {
        counter += 1
        const row = applyData({ id: `${name}-${counter}`, ...(defaults[name] ?? {}) }, data)
        rows().push(row)
        return row
      },
      createMany: async ({ data }: Row) => {
        for (const entry of data as Row[]) rows().push(applyData({ ...(defaults[name] ?? {}) }, entry))
        return { count: data.length }
      },
      update: async ({ where, data }: Row) => {
        const row = rows().find((entry) => matches(entry, where))
        // Like Prisma: P2025 when no record matches (also for extra filters).
        if (!row) throw Object.assign(new Error(`${name}.update: no row`), { code: "P2025" })
        // A snapshot, like the record Prisma returns.
        return { ...applyData(row, data) }
      },
      updateMany: async ({ where, data }: Row) => {
        const hit = rows().filter((row) => matches(row, where))
        hit.forEach((row) => applyData(row, data))
        return { count: hit.length }
      },
      upsert: async ({ where, update, create }: Row) => {
        const row = rows().find((entry) => matches(entry, where))
        if (row) return applyData(row, update)
        const created = applyData({ ...(defaults[name] ?? {}) }, create)
        rows().push(created)
        return created
      },
      deleteMany: async ({ where }: Row = {}) => {
        const before = rows().length
        tables[name] = rows().filter((row) => !matches(row, where))
        return { count: before - tables[name].length }
      },
    }
  }
  const client: Record<string, any> = new Proxy(
    {},
    {
      get: (_target, prop: string) => {
        if (prop === "$transaction") {
          return async (arg: unknown) => (typeof arg === "function" ? (arg as (tx: unknown) => unknown)(client) : Promise.all(arg as unknown[]))
        }
        if (prop === "then") return undefined
        return model(prop)
      },
    },
  )
  return client
}
