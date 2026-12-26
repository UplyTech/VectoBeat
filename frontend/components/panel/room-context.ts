"use client"

import { createContext, useContext } from "react"

/** What the frame of the Control Panel needs from the server that is open. Null in the account and admin area. */
export type Room = { userId: string; openSearch: () => void; openKeys: () => void }
export const RoomContext = createContext<Room | null>(null)
export const useRoom = () => useContext(RoomContext)
