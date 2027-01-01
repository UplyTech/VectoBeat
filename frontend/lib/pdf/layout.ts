/** Sizes and colours of the page. */
import { rgb } from "pdf-lib"

// --- Constants & Config ---

export const MARGIN = 50

export const PAGE_WIDTH = 595.28
export const PAGE_HEIGHT = 841.89
export const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2

// Brand Colors (Refined from CSS OKLCH)
// Primary: oklch(0.62 0.25 39) -> sRGB approx R=0.96, G=0.38, B=0.17 (#F5612B)
export const COLOR_PRIMARY = rgb(0.96, 0.38, 0.17)

// Secondary: Dark Grey (Neutral) instead of Purple
export const COLOR_SECONDARY = rgb(0.2, 0.2, 0.2)

export const COLOR_TEXT = rgb(0.1, 0.1, 0.1)
export const COLOR_TEXT_LIGHT = rgb(0.4, 0.4, 0.4)
export const COLOR_BORDER = rgb(0.85, 0.85, 0.85)
export const COLOR_TABLE_STRIPE = rgb(0.98, 0.98, 1.0)
