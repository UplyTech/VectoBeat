import { NextResponse } from "next/server"
import { getBotCommands } from "@/lib/commands"

export async function GET() {
  return NextResponse.json({ commands: await getBotCommands() })
}
