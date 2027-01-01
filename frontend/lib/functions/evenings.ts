import type { FunctionPage } from "./types"
import { GAMES } from "./evenings/games"
import { PLANNED } from "./evenings/planned"

export const EVENINGS: FunctionPage[] = [...GAMES, ...PLANNED]
