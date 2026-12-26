import { logError } from "./utils/error-handling"

type FetchOptions = RequestInit & {
  data?: unknown
}

export class ApiError extends Error {
  status: number
  statusText: string

  constructor(message: string, status: number, statusText: string) {
    super(message)
    this.name = "ApiError"
    this.status = status
    this.statusText = statusText
  }
}

/** Our routes answer with `{ error, details? }` or `{ error: { code, message } }`. People should see the words, not the JSON. */
export const errorMessage = (body: string) => {
  try {
    const payload = JSON.parse(body)
    const error = typeof payload?.error === "object" ? payload.error?.message : payload?.error
    if (typeof error !== "string") return typeof payload?.message === "string" ? payload.message : body
    return typeof payload.details === "string" ? `${error}: ${payload.details}` : error
  } catch {
    return body
  }
}

async function handleResponse<T>(response: Response): Promise<T> {
  if (response.ok) {
    const contentType = response.headers.get("content-type")
    if (contentType && contentType.includes("application/json")) {
      return response.json()
    }
    // @ts-expect-error - Assuming text response can be cast to T
    return response.text()
  }

  const errorText = await response.text()
  throw new ApiError(errorMessage(errorText) || "API request failed", response.status, response.statusText)
}

/**
 * True when the request was cut off by a timeout rather than by the caller.
 * AbortSignal.timeout() rejects with a "TimeoutError"; a hand-rolled timeout
 * marks itself by aborting with a "TimeoutError" reason, e.g.
 * controller.abort(new DOMException("...", "TimeoutError")). A plain
 * controller.abort() counts as the caller's own abort.
 */
export const isTimeoutAbort = (error: unknown, signal?: AbortSignal | null) => {
  const errorName = (error as { name?: unknown } | null)?.name
  if (errorName === "TimeoutError") return true
  if (!signal?.aborted) return false
  const reasonName = (signal.reason as { name?: unknown } | null | undefined)?.name
  return reasonName === "TimeoutError"
}

export async function apiClient<T>(endpoint: string, options: FetchOptions = {}): Promise<T> {
  const { data, headers: customHeaders, ...restOptions } = options

  const defaultHeaders: Record<string, string> = {
    "Content-Type": "application/json",
  }

  const config: RequestInit = {
    method: data ? "POST" : "GET",
    headers: {
      ...defaultHeaders,
      ...customHeaders,
    },
    ...restOptions,
  }

  if (data) {
    config.body = JSON.stringify(data)
  }

  try {
    const response = await fetch(endpoint, config)
    return await handleResponse<T>(response)
  } catch (error: any) {
    if (error instanceof ApiError || error?.name === "ApiError") {
      logError(`[API Client] ${error.status} ${error.statusText}: ${error.message}`, error)
    } else if (isTimeoutAbort(error, restOptions.signal)) {
      logError(`[API Client] Timeout for endpoint ${endpoint}`, error)
    } else if (error?.name === "AbortError" || error?.name === "DOMException") {
      // A caller that aborts its own request (e.g. on unmount) is not an error worth logging.
      if (!restOptions.signal?.aborted) {
        logError(`[API Client] Abort for endpoint ${endpoint}`, error)
      }
    } else {
      logError(`[API Client] Network or other error for endpoint ${endpoint}`, error)
    }
    throw error
  }
}
