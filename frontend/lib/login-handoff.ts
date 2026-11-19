/**
 * Browser side of the Discord login redirect (R6-3). The session token is no
 * longer in the URL: the callback sets it as an HttpOnly cookie, and requests
 * without an Authorization header use that cookie. The redirect carries only
 * `user_id`. When it is present a new login just happened, so a token stored
 * from an earlier login is dropped (it would override the cookie), the user
 * id is stored, and the login parameters are removed from the address bar.
 */
const LOGIN_PARAMS = ["token", "user_id", "avatar", "email", "phone"]

export const adoptLoginFromUrl = (): { userId: string | null } => {
  if (typeof window === "undefined") return { userId: null }
  const url = new URL(window.location.href)
  const userId = url.searchParams.get("user_id")
  const hasLoginParams = LOGIN_PARAMS.some((key) => url.searchParams.has(key))
  if (!hasLoginParams) return { userId: null }
  try {
    localStorage.removeItem("discord_token")
    if (userId) localStorage.setItem("discord_user_id", userId)
  } catch {
    // Storage blocked: the cookie session still works.
  }
  LOGIN_PARAMS.forEach((key) => url.searchParams.delete(key))
  const query = url.searchParams.toString()
  window.history.replaceState(window.history.state, document.title, `${url.pathname}${query ? `?${query}` : ""}${url.hash}`)
  return { userId }
}
