import { reportError } from "../error-report"
import { handlePrismaError } from "../prisma"

export const logError = (message: string, error: unknown) => {
  handlePrismaError(error)
  // eslint-disable-next-line no-console
  console.error("[ERROR]", message, error)
  reportError(error, { area: message })
}

export const logSecurityError = (message: string, error?: unknown) => {
  // eslint-disable-next-line no-console
  console.error("[SECURITY]", message, error)
}
