/** What several files here share. */
import type { ServiceDeps } from "./service"
import { ask, labelOf } from "./github-client"

export const listLabels = async (deps: ServiceDeps = {}) => ((await ask("/labels", deps, { query: { per_page: "100" } })) ?? []).map(labelOf) as Array<{ name: string; color: string }>
