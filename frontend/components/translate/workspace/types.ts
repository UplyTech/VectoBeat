/** Views and servers. */
import type { Area } from "@/lib/translations"

export type View = "overview" | "mine" | Area
export type Server = { id: string; name: string }
