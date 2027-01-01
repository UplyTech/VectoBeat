import type { FunctionPage } from "./types"
import { PLAYING } from "./listen/playing"
import { COLLECTING } from "./listen/collecting"
import { SOUNDING } from "./listen/sounding"

export const LISTEN: FunctionPage[] = [...PLAYING, ...COLLECTING, ...SOUNDING]
