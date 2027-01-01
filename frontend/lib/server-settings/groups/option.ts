/** What an option is. */
import type { MembershipTier } from "@/lib/memberships"
import type { ServerFeatureSettings } from "../types"

type OptionType = "boolean" | "select" | "range" | "multiselect" | "text" | "color"

export interface ServerFeatureOption {
  key: keyof ServerFeatureSettings
  label: string
  description: string
  type: OptionType
  minTier?: MembershipTier
  choices?: Array<{
    value: string
    label: string
    minTier?: MembershipTier
  }>
  min?: number
  max?: number
  step?: number
  unit?: string
  options?: Array<{ value: string; label: string }>
  placeholder?: string
  maxLength?: number
}

export interface ServerFeatureGroup {
  id: string
  title: string
  description: string
  options: ServerFeatureOption[]
}
