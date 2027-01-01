/** The keys of the system. */

export const maskValue = (value: string | null) => {
  if (!value) return null
  const trimmed = value.trim()
  if (!trimmed) return null
  const tail = trimmed.slice(-4)
  const hidden = "•".repeat(Math.max(trimmed.length - 4, 4))
  return `${hidden}${tail}`
}

export const KEY_DEFINITIONS = [
  {
    id: "control_panel",
    label: "Control panel API",
    envVars: ["CONTROL_PANEL_API_KEY"],
    description: "Authorizes bot + panel control calls, including routing and lifecycle actions.",
    required: true,
    category: "core",
  },
  {
    id: "queue_sync",
    label: "Queue sync",
    envVars: ["QUEUE_SYNC_API_KEY"],
    description: "Secures queue sync stream between workers, lavalink nodes, and the panel.",
    required: true,
    category: "sync",
  },
  {
    id: "status_api",
    label: "Status API",
    envVars: ["BOT_STATUS_API_KEY", "STATUS_API_KEY"],
    description: "Used to pull live shard health and push control signals.",
    required: true,
    category: "status",
  },
  {
    id: "status_events",
    label: "Status event push",
    envVars: ["STATUS_API_PUSH_SECRET", "STATUS_API_EVENT_SECRET"],
    description: "Authenticates status webhooks + event broadcasts.",
    required: false,
    category: "status",
  },
  {
    id: "server_settings",
    label: "Server settings broadcast",
    envVars: ["SERVER_SETTINGS_API_KEY"],
    description: "Protects server settings fanout from the panel to the bot fleet.",
    required: true,
    category: "core",
  },
  {
    id: "telemetry",
    label: "Telemetry ingest",
    envVars: ["QUEUE_TELEMETRY_API_KEY"],
    description: "Authorizes queue + listener telemetry submissions.",
    required: false,
    category: "metrics",
  },
  {
    id: "analytics",
    label: "Analytics export",
    envVars: ["ANALYTICS_API_KEY"],
    description: "Secures internal analytics exports + dashboards.",
    required: false,
    category: "metrics",
  },
  {
    id: "alerts",
    label: "Alerting hooks",
    envVars: ["ALERTS_API_KEY"],
    description: "Gates paging and incident notifications from automation flows.",
    required: false,
    category: "alerts",
  },
] as const
