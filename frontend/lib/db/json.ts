/** JSON columns as plain objects. */

export const asJsonObject = <T>(value: unknown | null | undefined): T | null => {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null
  }
  return value as T
}
