"use client"

import { useSyncExternalStore } from "react"
import { deck } from "./deck"

export const useDeck = () => useSyncExternalStore(deck.subscribe, deck.get, deck.getServer)
