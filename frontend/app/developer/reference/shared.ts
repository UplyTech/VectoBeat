/** What several files here share. */
import { siteUrl } from "@/lib/seo"

export const API_BASE = `${siteUrl}/api/v1`

export const curl = (path: string, method = "GET", body?: string) =>
  [
    `curl ${method === "GET" ? "" : `-X ${method} `}"${API_BASE}${path}" \\`,
    `  -H "Authorization: Bearer $VECTOBEAT_TOKEN"${body ? " \\" : ""}`,
    ...(body ? [`  -H "Content-Type: application/json" \\`, `  -d '${body}'`] : []),
  ].join("\n")
