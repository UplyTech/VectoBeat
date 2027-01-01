/** The settings as the Control Panel shows them. */
import type { ServerFeatureGroup } from "./groups/option"
import { MUSIC_GROUPS } from "./groups/music"
import { MESSAGE_GROUPS } from "./groups/messages"
import { TOOL_GROUPS } from "./groups/tools"

export type { ServerFeatureOption, ServerFeatureGroup } from "./groups/option"
export { PLAN_SONG_MINUTES } from "./groups/music"

export const SERVER_FEATURE_GROUPS: ServerFeatureGroup[] = [
  ...MUSIC_GROUPS,
  ...MESSAGE_GROUPS,
  ...TOOL_GROUPS,
]
