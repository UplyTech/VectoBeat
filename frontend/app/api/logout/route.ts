import type { NextRequest } from "next/server"
import { handleLogout } from "@/lib/logout"

// Ends only the caller's own sessions; see lib/logout.ts.
export async function POST(request: NextRequest) {
  return handleLogout(request)
}
