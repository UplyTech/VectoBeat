import { reportError, tellDatabase } from "../error-report"

export const logError = (message: string, error: unknown) => {
  tellDatabase(error)
  console.error("[ERROR]", message, error)
  reportError(error, { area: message })
}

export const logSecurityError = (message: string, error?: unknown) => {
   
  console.error("[SECURITY]", message, error)
}
