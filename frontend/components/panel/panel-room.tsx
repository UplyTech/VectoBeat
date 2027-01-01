"use client"

import { PlayerProvider } from "./player-context"
import { UndoProvider } from "./undo"
import { accentStyle, type Props } from "./panel-room/input"
import { Inside } from "./panel-room/inside"

export { soundSeenKey } from "./panel-room/input"

/** Everything that all pages of one server share: player state, undo, search, keyboard and colour. */
export function PanelRoom(props: Props) {
  return (
    <div className="muted-scrollbar" style={accentStyle(props.accent)}>
      <UndoProvider>
        <PlayerProvider key={props.server.id} guildId={props.server.id} socket={props.socket}>
          <Inside {...props} />
        </PlayerProvider>
      </UndoProvider>
    </div>
  )
}
