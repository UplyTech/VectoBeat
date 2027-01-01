"use client"

/** Chooses a command and fills it in. */
import type { Dispatch, SetStateAction } from "react"
import { Check, Copy } from "lucide-react"
import { Block } from "../ui"
import type { BotCommandGroup, BotCommand } from "@/lib/bot-commands"
import { commandName } from "@/lib/command-names"
import { useText, useUiLanguage } from "@/lib/ui-language"
import { ParameterField, type Values } from "./parameter-field"

export const CommandChoice = ({ command, commands, pick, groups, filled, setName, setValues, copied, full, setCopied }: {
  command: BotCommand
  commands: BotCommand[] | null
  pick: (entry: BotCommand) => void
  groups: BotCommandGroup[]
  filled: Values
  setName: Dispatch<SetStateAction<string | null>>
  setValues: Dispatch<SetStateAction<Values>>
  copied: boolean
  full: string
  setCopied: Dispatch<SetStateAction<boolean>>
}) => {
  const text = useText()
  const language = useUiLanguage()

  return (
    <Block>
      <div className="grid gap-4">
        <label className="grid gap-1.5 font-medium">
          {text({ en: "Command", de: "Befehl" })}
          <select
            value={command.name}
            onChange={(event) => {
              const next = commands?.find((entry) => entry.name === event.target.value)
              if (next) pick(next)
            } }
            className="field font-mono"
          >
            {groups.map((group) => (
              <optgroup key={group.category.en} label={text(group.category)}>
                {group.commands.map((entry) => (
                  <option key={entry.name} value={entry.name}>
                    {commandName(`/${entry.name}`, language)}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          <span className="font-normal text-foreground/65">{text(command.description)}{language !== "en" && commandName(command.name, language) !== command.name && <> {text({ en: "In English:", de: "Auf Englisch:" })} <span lang="en">/{command.name}</span></>}</span>
        </label>
        {command.parameters.map((parameter) => (
          <ParameterField key={`${command.name} ${parameter.name}`} parameter={parameter} value={filled[parameter.name] ?? ""} onChange={(value) => { setName(command.name); setValues({ ...filled, [parameter.name]: value }) } } />
        ))}
        {command.needs.length > 0 && <p className="text-foreground/65">{text({ en: "Needs the right:", de: "Braucht das Recht:" })} {command.needs.map((right) => text(right)).join(", ")}</p>}
        <div className="relative flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-background px-4 py-3">
          <span role="status" className="sr-only">{copied && text({ en: "Copied", de: "Kopiert" })}</span>
          <code className="min-w-0 break-words font-mono text-lg text-primary">{full}</code>
          <button
            type="button"
            onClick={() => void navigator.clipboard.writeText(full).then(() => {
              setCopied(true)
              window.setTimeout(() => setCopied(false), 1600)
            })}
            className="btn btn-sm btn-line"
          >
            {copied ? <Check size={16} /> : <Copy size={16} />} {copied ? text({ en: "Copied", de: "Kopiert" }) : text({ en: "Copy", de: "Kopieren" })}
          </button>
        </div>
      </div>
    </Block>
  )
}
