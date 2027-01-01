"use client"

import { useSyncExternalStore } from "react"
import { SettingRow } from "@/components/panel/feature-settings"
import { Block, Switch } from "@/components/panel/ui"
import { chooseLessMotion, lessMotionChosen, onMotionChange } from "@/lib/motion"
import { useText } from "@/lib/ui-language"

/** Stays in this browser, so nobody has to be asked and nothing is sent. */
export const LessMotion = () => {
  const text = useText()
  const chosen = useSyncExternalStore(onMotionChange, lessMotionChosen, () => false)
  const label = text({ en: "Less motion", de: "Weniger Bewegung" })
  return (
    <Block title={text({ en: "Display", de: "Darstellung" })}>
      <SettingRow id="less-motion" label={label} description={text({ en: "Pages stand still, and nothing spins or slides in. Holds for this browser.", de: "Seiten stehen still, und nichts dreht sich oder gleitet herein. Gilt für diesen Browser." })}>
        <Switch id="less-motion" describedBy="less-motion-hint" checked={chosen} onChange={chooseLessMotion} label={label} />
      </SettingRow>
    </Block>
  )
}
