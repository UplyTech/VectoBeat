import type { NextRequest } from "next/server"
import { settingsForBot } from "@/lib/settings/for-bot"

/** The settings the bot needs (bot/src/configs/managed.py). */
export const GET = (request: NextRequest) => settingsForBot(request)
