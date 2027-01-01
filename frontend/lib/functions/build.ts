import type { FunctionPage } from "./types"
import { CONNECTED } from "./build/connected"
import { FOR_DEVELOPERS } from "./build/developers"

export const BUILD: FunctionPage[] = [...CONNECTED, ...FOR_DEVELOPERS]
