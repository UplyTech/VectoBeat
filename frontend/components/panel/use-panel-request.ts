"use client"

import { useCallback } from "react"
import { apiClient } from "@/lib/api-client"
import { readSocketClientAuth } from "@/lib/socket-client-auth"

type Options = { method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"; data?: Record<string, unknown> }

/** Calls one of our own routes as the signed-in person. Fields go into the address for GET and into the body otherwise. */
export function usePanelRequest() {
  return useCallback(async <R,>(path: string, { method = "GET", data = {} }: Options = {}): Promise<R> => {
    const { token, discordId } = readSocketClientAuth()
    const fields = { ...data, discordId }
    const given = Object.entries(fields).filter(([, value]) => value !== undefined && value !== null && value !== "")
    const address = method === "GET" ? `${path}?${new URLSearchParams(given.map(([key, value]) => [key, String(value)]))}` : path
    return apiClient<R>(address, {
      method,
      cache: "no-store",
      credentials: "include",
      headers: { ...(method === "GET" ? {} : { "Content-Type": "application/json" }), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      ...(method === "GET" ? {} : { body: JSON.stringify(fields) }),
    })
  }, [])
}

/** Hands a file from one of our routes to the browser. */
export const saveFile = (content: Blob, name: string) => {
  const url = URL.createObjectURL(content)
  const link = document.createElement("a")
  link.href = url
  link.download = name
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
