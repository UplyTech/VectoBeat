import type { NextRequest } from "next/server"
import { answer } from "@/lib/community/core"
import { searchSolved } from "@/lib/community/forum"

/** Solved questions for the help search. */
export async function GET(request: NextRequest) {
  return answer(async () => ({ threads: await searchSolved(request.nextUrl.searchParams.get("q") ?? "") }))
}
