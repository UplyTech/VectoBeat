"use client"

import { createContext, useContext } from "react"

/** What the frame of the Control Panel needs from the server that is open. Null in the account and admin area. */
export type Room = { userId: string; openSearch: () => void; openKeys: () => void; /** Colour of the player if the server does not want the one of the cover. */ light: string | null }
export const RoomContext = createContext<Room | null>(null)
export const useRoom = () => useContext(RoomContext)
