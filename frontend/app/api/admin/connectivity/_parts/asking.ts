/** Asks a service, with a time limit. */
import { apiClient } from "@/lib/api-client"

export const fetchWithTimeout = async (url: string, token: string | null = null, extraHeaders: Record<string, string> = {}) => {
  // If it's not an HTTP(S) URL (e.g. mysql://, redis://), we assume it's "online" 
  // if it's configured, as we can't easily ping these protocols via fetch.
  if (!/^https?:\/\//i.test(url)) {
    return true
  }
  const controller = new AbortController()
  // Abort with a TimeoutError reason so apiClient logs it as a timeout, not as a caller abort.
  const id = setTimeout(() => controller.abort(new DOMException("Request timed out after 3000 ms", "TimeoutError")), 3000)
  try {
    const headers: HeadersInit = { ...extraHeaders }
    if (token) {
      headers["Authorization"] = `Bearer ${token}`
    }
    await apiClient(url, { signal: controller.signal, headers, cache: "no-store" })
    return true
  } catch (error: any) {
    // If it's an API error returning 400/401/403/404, the server is online but rejected the ping/auth
    if (
      error?.name === "ApiError" ||
      error?.status === 400 ||
      error?.status === 401 ||
      error?.status === 403 ||
      error?.status === 404
    ) {
      return true
    }
    return false
  } finally {
    clearTimeout(id)
  }
}
