/** Options for statistics, events and alerts. */
import type { ServerFeatureGroup } from "./option"

export const TOOL_GROUPS: ServerFeatureGroup[] = [
  {
    id: "analytics",
    title: "Statistics",
    description: "What the bot remembers about your music.",
    options: [
      {
        key: "analyticsMode",
        label: "Level of detail",
        description: "How closely we look at what you listen to.",
        type: "select",
        choices: [
          { value: "basic", label: "Totals" },
          { value: "advanced", label: "Per song and person", minTier: "starter" },
          { value: "predictive", label: "With trends and forecasts", minTier: "pro" },
        ],
      },
    ],
  },
  {
    id: "webhooks",
    title: "Send events",
    description: "Your own programs hear about it when something happens on the server.",
    options: [
      {
        key: "exportWebhooks",
        label: "Send events",
        description: "Every chosen event goes to your address.",
        type: "boolean",
        minTier: "pro",
      },
      {
        key: "webhookEndpoint",
        label: "Address",
        description: "Has to start with https://.",
        type: "text",
        minTier: "pro",
        maxLength: 500,
        placeholder: "https://example.com/vectobeat",
      },
      {
        key: "webhookSecret",
        label: "Secret word",
        description: "Every message is signed with it, so you can check that it comes from us.",
        type: "text",
        minTier: "pro",
        maxLength: 120,
      },
      {
        key: "webhookEvents",
        label: "Which events",
        description: "Without a choice, all of them are sent.",
        type: "multiselect",
        options: [
          { value: "track_start", label: "Song starts" },
          { value: "queue_idle", label: "Queue is empty" },
          { value: "dj_override", label: "Song is skipped" },
          { value: "incident_created", label: "Something breaks" },
          { value: "billing_usage", label: "Plan and billing" },
        ],
        minTier: "pro",
      },
    ],
  },
  {
    id: "automation",
    title: "What runs by itself",
    description: "The bot tidies the queue and continues when it gets stuck.",
    options: [
      {
        key: "aiRecommendations",
        label: "Song suggestions",
        description: "When the queue is empty, the bot continues with songs that fit.",
        type: "boolean",
        minTier: "pro",
      },
      {
        key: "automationLevel",
        label: "Tidy up",
        description: "Double songs disappear from the queue.",
        type: "select",
        choices: [
          { value: "off", label: "Off" },
          { value: "smart", label: "Remove double songs", minTier: "pro" },
          { value: "full", label: "Also continue after a stop", minTier: "pro" },
        ],
      },
      {
        key: "automationWindow",
        label: "Only at certain times",
        description: "Outside these hours the bot leaves the queue alone.",
        type: "text",
        minTier: "pro",
        maxLength: 11,
      },
    ],
  },
  {
    id: "security",
    title: "Alerts",
    description: "Who hears about it when something goes wrong.",
    options: [
      {
        key: "moderatorAlerts",
        label: "Report problems",
        description: "Our team hears about it when music breaks off or the queue is full.",
        type: "boolean",
      },
      {
        key: "incidentEscalation",
        label: "Report outages",
        description: "We get a message when the playback fails.",
        type: "boolean",
        minTier: "enterprise",
      },
      {
        key: "compliancePack",
        label: "Records for audits",
        description: "More detailed logs and exports.",
        type: "boolean",
        minTier: "enterprise",
      },
    ],
  },
]
