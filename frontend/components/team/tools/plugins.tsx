"use client"

import { Empty } from "@/components/panel/ui"
import { AreaHeader, Line, SureButton } from "../parts"
import { useText, useTr } from "@/lib/ui-language"
import { usePluginList } from "./plugins/use-plugin-list"
import { usePluginForm } from "./plugins/use-plugin-form"
import { pluginActions } from "./plugins/actions"
import { PluginWindow } from "./plugins/plugin-window"

export function PluginsTool() {
  const text = useText()
  const tr = useTr()
  const { fetchPlugins, setProblem, describe, problem, loading, plugins } = usePluginList()

  const {
    formData, setModalOpen, handleCreate, handleEdit, modalOpen, setFormData,
    handleAddSource, handleUpdateSource, handleRemoveSource, handleFileUpload,
  } = usePluginForm()

  const { handleDelete, handleSave } = pluginActions({ formData, setModalOpen, fetchPlugins, setProblem, describe })

  return (
    <>
      <AreaHeader area="plugins" actions={<button type="button" onClick={handleCreate} className="btn btn-flow">{text({ en: "Add a plugin", de: "Plugin hinzufügen" })}</button>} />
      {problem && <p role="alert" className="mb-5 text-amber-300">{problem}</p>}
      {loading && <p role="status" className="text-foreground/60">{text({ en: "Loading …", de: "Wird geladen …" })}</p>}
      {!loading && plugins.length === 0 && <Empty title={text({ en: "No plugin yet", de: "Noch kein Plugin" })}>{text({ en: "Servers see this page only once there is a plugin.", de: "Server sehen diese Seite erst, wenn es ein Plugin gibt." })}</Empty>}
      <ul>
        {plugins.map((plugin) => (
          <Line
            key={plugin.id}
            title={`${plugin.name} ${plugin.version}`}
            side={
              <>
                <button type="button" onClick={() => handleEdit(plugin)} className="btn btn-sm btn-line">{text({ en: "Change", de: "Ändern" })}</button>
                <SureButton question={text({ en: "Delete it on all servers?", de: "Auf allen Servern löschen?" })} yes={text({ en: "Delete", de: "Löschen" })} onYes={() => handleDelete(plugin.id)}>{text({ en: "Delete", de: "Löschen" })}</SureButton>
              </>
            }
          >
            {plugin.description}
            <span className="block">
              {text({ en: "by ", de: "von " })}{plugin.author}, {plugin.enabled ? text({ en: "switched on", de: "eingeschaltet" }) : <span className="text-amber-300">{text({ en: "switched off", de: "ausgeschaltet" })}</span>}, {plugin.verified ? text({ en: "checked by us", de: "von uns geprüft" }) : text({ en: "not checked yet", de: "noch nicht geprüft" })}
            </span>
          </Line>
        ))}
      </ul>

      <PluginWindow
        {...{
          modalOpen, setModalOpen, formData, setFormData, handleAddSource, handleUpdateSource,
          handleRemoveSource, handleFileUpload, handleSave,
        }}
      />
    </>
  )
}
