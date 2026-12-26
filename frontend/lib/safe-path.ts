/** A path on this site from an address, or the fallback. Other sites, "//host" and unusual characters are refused. */
export const safePath = (value: string | string[] | null | undefined, fallback = "/control-panel") => {
  const path = Array.isArray(value) ? value[0] : value
  return path && /^\/[A-Za-z0-9/_\-?=&#]*$/.test(path) && !path.startsWith("//") ? path : fallback
}
