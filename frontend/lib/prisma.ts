import { PrismaMariaDb } from "@prisma/adapter-mariadb"
import { Prisma, PrismaClient } from "@prisma/client"
import { openPool } from "./database-pool"
import { setDatabaseListener } from "./error-report"

type GlobalWithPrisma = typeof globalThis & {
  prisma?: PrismaClient
}

const globalForPrisma = globalThis as GlobalWithPrisma
let prismaClient: PrismaClient | null = globalForPrisma.prisma ?? null

/** A new pool for every connect: after a reset, calls still running on the old client open their own. */
const adapterFor = (address: string) => ({
  provider: "mysql" as const,
  adapterName: "@prisma/adapter-mariadb" as const,
  connect: () => new PrismaMariaDb(openPool(address), { disposeExternalPool: true }).connect(),
})

const PrismaInitError = (Prisma as any).PrismaClientInitializationError
const PrismaRustError = (Prisma as any).PrismaClientRustPanicError
const PrismaUnknownError = (Prisma as any).PrismaClientUnknownRequestError
const PrismaValidationError = (Prisma as any).PrismaClientValidationError

export const isInstanceOf = (value: unknown, ctor?: new (..._args: any[]) => Error) =>
  typeof ctor === "function" && !!ctor.prototype && value instanceof ctor

const shouldResetPrisma = (error: unknown) => {
  if (
    isInstanceOf(error, PrismaInitError) ||
    isInstanceOf(error, PrismaRustError) ||
    isInstanceOf(error, PrismaUnknownError) ||
    isInstanceOf(error, PrismaValidationError)
  ) {
    return true
  }

  if (error instanceof Error && /server has closed the connection/i.test(error.message)) {
    return true
  }

  return false
}

const detachClient = () => {
  if (process.env.NODE_ENV !== "production") {
    delete globalForPrisma.prisma
  }
  prismaClient = null
}

export const resetPrismaClient = async () => {
  if (prismaClient) {
    try {
      await prismaClient.$disconnect()
    } catch {
      // ignore disconnect errors, we're resetting anyway
    }
  }
  detachClient()
}

export const handlePrismaError = (error: unknown) => {
  if (shouldResetPrisma(error)) {
    resetPrismaClient().catch(() => undefined)
  }
}

setDatabaseListener(handlePrismaError)

export const getPrismaClient = () => {
  if (!process.env.DATABASE_URL) {
    return null
  }

  if (!prismaClient) {
    prismaClient = new PrismaClient({
      adapter: adapterFor(process.env.DATABASE_URL),
      log: process.env.NODE_ENV === "production" ? ["error"] : ["error", "warn"],
    })

    if (process.env.NODE_ENV !== "production") {
      globalForPrisma.prisma = prismaClient
    }
  }

  return prismaClient
}
