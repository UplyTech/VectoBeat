import type { FunctionPage } from "./types"
import { CONNECTED } from "./groups/connected"
import { FOR_DEVELOPERS } from "./groups/developers"

export const BUILD: FunctionPage[] = [...CONNECTED, ...FOR_DEVELOPERS]
