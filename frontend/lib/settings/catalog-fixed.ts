/** Values that only stand in the environment, and why. */
import type { Words } from "@/lib/i18n/translate"

// ------------------------------------------------------------------ what stays in the .env
export const FIXED_REASONS = {
  storage: { en: "Without it VectoBeat does not get to the database or to Redis, and the settings are kept there.", de: "Ohne diesen Wert kommt VectoBeat nicht an die Datenbank oder an Redis, und dort liegen die Einstellungen." },
  key: { en: "Stored data depend on it. With a new value they can no longer be read or compared.", de: "Daran hängen gespeicherte Daten. Mit einem neuen Wert lassen sie sich nicht mehr lesen oder vergleichen." },
  service: { en: "Bot and website recognise each other by it, also when the bot fetches these settings.", de: "Daran erkennen sich Bot und Website, auch wenn der Bot diese Einstellungen holt." },
  host: { en: "Address or port in our own network. A mistake would separate bot and website.", de: "Adresse oder Port im eigenen Netz. Ein Fehler würde Bot und Website trennen." },
  shell: { en: "These are commands that run on the server itself.", de: "Das sind Befehle, die auf dem Server selbst laufen." },
  access: { en: "Somebody could use it to get in from outside or to lock everybody out.", de: "Damit könnte sich jemand von außen Zugriff verschaffen oder alle aussperren." },
  login: { en: "With a wrong value nobody could sign in any more, not even here.", de: "Mit einem falschen Wert könnte sich niemand mehr anmelden, auch hier nicht." },
  licence: { en: "Decides at the very start whether this copy may run in public.", de: "Entscheidet gleich beim Start, ob diese Kopie öffentlich laufen darf." },
  build: { en: "Becomes a fixed part of the website when it is built.", de: "Wird beim Bauen der Website fest eingetragen." },
  machine: { en: "Counts only for this one server or process.", de: "Gilt nur für diesen einen Server oder Prozess." },
  script: { en: "Is read only by a script of its own, not by website or bot.", de: "Wird nur von einem eigenen Skript gelesen, nicht von Website oder Bot." },
} satisfies Record<string, Words>

export type FixedReason = keyof typeof FIXED_REASONS
export type Fixed = { key: string; reason: FixedReason }

const FIXED_KEYS: Record<FixedReason, string[]> = {
  storage: ["DATABASE_URL", "REDIS_HOST", "REDIS_PORT", "REDIS_USERNAME", "REDIS_PASSWORD", "REDIS_DB", "REDIS_URL", "REDIS_CA_PATH", "CACHE_URL", "UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_WS_URL"],
  key: ["DATA_ENCRYPTION_KEY", "TWO_FACTOR_ENCRYPTION_KEY", "NEXTAUTH_SECRET", "AUTH_SECRET", "SECRET_KEY", "PAGEVIEW_IP_HMAC_SECRET", "SHARE_PICTURE_SECRET", "ANALYTICS_HASH_SALT"],
  service: [
    "CONTROL_PANEL_API_KEY", "CONTROL_PANEL_API_ENABLED", "CONTROL_PANEL_API_TIMEOUT", "CONTROL_PANEL_API_CACHE_TTL", "SERVER_SETTINGS_API_KEY", "SERVER_SETTINGS_BOT_ACTOR_ID", "STATUS_API_KEY", "BOT_STATUS_API_KEY",
    "STATUS_API_PUSH_SECRET", "STATUS_API_EVENT_SECRET", "STATUS_API_USAGE_SECRET", "STATUS_API_PUSH_TOKEN", "STATUS_API_EVENT_TOKEN", "STATUS_API_USAGE_TOKEN", "QUEUE_SYNC_API_KEY", "QUEUE_TELEMETRY_API_KEY", "TELEMETRY_API_KEY",
    "TELEMETRY_INGEST_TOKEN", "LOG_INGEST_TOKEN", "ANALYTICS_API_KEY", "ALERTS_API_KEY", "SUCCESS_POD_API_SECRET", "AUTOMATION_LOG_SECRET", "SCALE_CONTACT_API_SECRET", "CONCIERGE_API_SECRET", "ENTITLEMENT_AUDIT_SECRET",
  ],
  host: [
    "PORT", "BOT_API_BASE_URL", "BOT_STATUS_API_URL", "BOT_STATUS_API_FALLBACK_URLS", "SERVER_SETTINGS_API_URL", "STATUS_API_URL", "STATUS_API_ENABLED", "STATUS_API_HOST", "STATUS_API_PORT", "STATUS_API_PUSH_URL", "STATUS_API_EVENT_URL",
    "STATUS_API_USAGE_URL", "CONTROL_PANEL_API_BASE_URL", "TELEMETRY_API_URL", "TELEMETRY_INGEST_URL", "QUEUE_SYNC_ENDPOINT", "QUEUE_TELEMETRY_ENDPOINT", "METRICS_HOST", "METRICS_PORT", "BRANDING_CNAME_TARGET",
    // The bot sends its service keys there.
    "ANALYTICS_ENDPOINT", "ALERTS_MODERATOR_ENDPOINT", "ALERTS_INCIDENT_ENDPOINT", "ALERTS_PRIORITY_ENDPOINT", "ALERTS_COMPLIANCE_ENDPOINT",
  ],
  shell: ["STATUS_CONTROL_START_CMD", "STATUS_CONTROL_STOP_CMD", "STATUS_CONTROL_RELOAD_CMD", "STATUS_CONTROL_RELOAD_COMMANDS_CMD", "STATUS_CONTROL_RESTART_FRONTEND_CMD"],
  access: [
    "SKIP_API_AUTH", "DISABLE_API_AUTH", "ALLOW_UNAUTHENTICATED", "STATUS_API_ALLOW_UNAUTHENTICATED", "STATUS_API_ALLOW_OPEN", "TRUST_CLOUDFLARE", "TRUSTED_PROXY_HOPS", "RATE_LIMIT_IP_HEADER", "SOCKET_ALLOWED_ORIGINS", "ALLOWED_REDIRECT_ORIGINS",
    "MAINTENANCE_MODE", "UPLYTECH_CENTRAL_ACCESS", "UPLYTECH_JWKS_URL", "UPLYTECH_ASSERTION_ISSUER", "UPLYTECH_ASSERTION_AUDIENCE", "SUCCESS_POD_STAFF_IDS", "CONCIERGE_STAFF_IDS", "COMPLIANCE_EXPORT_ADMIN_IDS", "ANALYTICS_EXPORT_PATH", "BLOG_UPLOAD_DIR", "ANALYTICS_STORAGE_PATH",
    "GITHUB_API_URL",
  ],
  login: ["DISCORD_CLIENT_ID", "DISCORD_CLIENT_SECRET"],
  licence: ["VECTOBEAT_LICENSE_KEY", "LICENSE_API_URL", "LICENSE_PUBLIC_KEYS"],
  build: [
    "NODE_ENV", "NEXT_TELEMETRY_DISABLED", "CSP_IMG_SOURCES", "NEXT_PUBLIC_URL", "NEXT_PUBLIC_DISCORD_CLIENT_ID", "NEXT_PUBLIC_DISCORD_SERVER_ID", "NEXT_PUBLIC_INVITE_TO_WELCOME", "NEXT_PUBLIC_PLAN_CAPABILITIES",
    "NEXT_PUBLIC_PRICING_CURRENCY", "NEXT_PUBLIC_BRANDING_CNAME_TARGET", "NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY", "NEXT_PUBLIC_ALLOWED_REDIRECT_ORIGINS", "NEXT_PUBLIC_APP_VERSION",
  ],
  machine: ["RETENTION_JOBS_DISABLED", "SKIP_REMOTE_METRICS", "SKIP_BOT_STATUS", "ALLOW_LOCAL_STATUS_FALLBACKS", "CONFIG_PATH", "PLAN_CAPABILITIES_PATH", "VERCEL", "VERCEL_URL", "VERCEL_REGION", "FLY_REGION", "AWS_REGION"],
  script: [
    "COMPLIANCE_DELIVERY_MODE", "COMPLIANCE_EXPORT_TYPES", "COMPLIANCE_EXPORT_FORMAT", "COMPLIANCE_EXPORT_BASE_URL", "COMPLIANCE_EXPORT_BEARER", "COMPLIANCE_EXPORT_GUILD_ID", "COMPLIANCE_EXPORT_DISCORD_ID", "COMPLIANCE_EXPORT_OUTPUT",
    "COMPLIANCE_ENCRYPTION_KEY", "COMPLIANCE_S3_BUCKET", "COMPLIANCE_S3_REGION", "COMPLIANCE_S3_PREFIX", "AWS_DEFAULT_REGION", "COMPLIANCE_SFTP_HOST", "COMPLIANCE_SFTP_USER", "COMPLIANCE_SFTP_PORT", "COMPLIANCE_SFTP_IDENTITY_FILE", "COMPLIANCE_SFTP_PATH",
    "COMPLIANCE_EXIT_ON_FAILURE",
  ],
}

export const FIXED: Fixed[] = (Object.keys(FIXED_KEYS) as FixedReason[]).flatMap((reason) => FIXED_KEYS[reason].map((key) => ({ key, reason })))
