/** What several files here share. */
import type { ServerFeatureOption, ServerFeatureSettings } from "@/lib/server-settings"

export const optionMap = new Map<keyof ServerFeatureSettings, ServerFeatureOption>()
