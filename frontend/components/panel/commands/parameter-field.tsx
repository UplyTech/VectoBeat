"use client"

/** The field for one part of a command. */
import type { CommandParameter } from "@/lib/bot-commands"
import { optionName } from "@/lib/command-names"
import { useText, useUiLanguage } from "@/lib/ui-language"

export type Values = Record<string, string>

/** The field that fits what the bot expects: a choice, a switch, a number or text. */
export function ParameterField({ parameter, value, onChange }: { parameter: CommandParameter; value: string; onChange: (value: string) => void }) {
  const text = useText()
  const name = optionName(parameter.name, useUiLanguage())
  const choices = parameter.type === "boolean" ? [{ en: "Yes", de: "Ja" }, { en: "No", de: "Nein" }] : parameter.choices
  const isNumber = parameter.type === "integer" || parameter.type === "number"
  return (
    <label className="grid gap-1.5 font-medium">
      <span>
        <code className="font-mono">{name}</code>{name !== parameter.name && <code lang="en" className="ml-2 font-mono text-sm font-normal text-foreground/60">{parameter.name}</code>}
        {!parameter.required && <span className="font-normal text-foreground/60"> {text({ en: "(optional)", de: "(kann fehlen)" })}</span>}
      </span>
      {text(parameter.description) && <span className="font-normal text-foreground/65">{text(parameter.description)}</span>}
      {choices.length > 0 ? (
        <select value={value} onChange={(event) => onChange(event.target.value)} className="field">
          <option value="">{text({ en: "Choose", de: "Auswählen" })}</option>
          {choices.map((choice) => (
            <option key={choice.en} value={text(choice)}>
              {text(choice)}
            </option>
          ))}
        </select>
      ) : (
        <input value={value} type={isNumber ? "number" : "text"} min={parameter.min ?? undefined} max={parameter.max ?? undefined} onChange={(event) => onChange(event.target.value)} className="field" />
      )}
    </label>
  )
}
