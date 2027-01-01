"use client"

import type { ReactNode } from "react"
import { Block } from "./ui"
import { SERVER_FEATURE_GROUPS, type ServerFeatureSettings } from "@/lib/server-settings"
import type { Common } from "./feature-settings/row"
import { SettingsLoading } from "./feature-settings/loading"
import { Option } from "./feature-settings/option"

export { SettingRow } from "./feature-settings/row"
export { Choice, TextSetting, SliderSetting } from "./feature-settings/controls"
export { SettingsLoading } from "./feature-settings/loading"

type Props = Common & {
  groups: string[]
  loading: boolean
  /** Settings that are not shown, for example because they need another one first. */
  hide?: Array<keyof ServerFeatureSettings>
  /** More rows at the end of a group. */
  extra?: Record<string, ReactNode>
}

export function FeatureSettings({ groups, loading, hide = [], extra = {}, ...rest }: Props) {
  if (loading) return <SettingsLoading />
  return (
    <>
      {SERVER_FEATURE_GROUPS.filter((group) => groups.includes(group.id)).map((group) => (
        <Block key={group.id} title={group.title} note={group.description}>
          {group.options.filter((option) => !hide.includes(option.key)).map((option) => (
            <Option key={option.key} option={option} {...rest} />
          ))}
          {extra[group.id]}
        </Block>
      ))}
    </>
  )
}
