/**
 * Reports errors of the website to Sentry, only with SENTRY_DSN (docs/errors.md).
 * What leaves the server is the error, its place in the code and the route.
 * No account, no IP, no address, no cookie, no form.
 */
import type { ErrorEvent } from "@sentry/node"

import { setReporter } from "./error-report"
import { settingsEnv } from "./settings"

const RULES: Array<[RegExp, string]> = [
  [/\b([a-z][a-z\d+.-]*:\/\/)[^\s/@]+@/gi, "$1"],
  [/[^\s@<>"'()]+@[^\s@<>"'()]+\.[a-z]{2,}/gi, "[mail]"],
  [/\b(Bearer|Bot|Basic)\s+\S+/g, "$1 [key]"],
  [/\?[^\s"')]+/g, ""],
  [/\b\d{1,3}(?:\.\d{1,3}){3}\b/g, "[ip]"],
  [/(?<![\w:])(?:[\da-f]{1,4}:){2,7}(?::?[\da-f]{1,4}){1,7}(?![\w:])|(?<![\w:])(?:[\da-f]{1,4}:)*:(?::?[\da-f]{1,4})+(?![\w:])/gi, "[ip]"],
  [/\b\d{15,21}\b/g, "[id]"],
  [/\b(?=[\w-]*\d)[\w-]{24,}(?:\.[\w-]+)*\b/g, "[key]"],
]

/** A message without anything that points to a person or opens a door. */
export const withoutPersons = (text: string) => RULES.reduce((cleaned, [rule, instead]) => cleaned.replace(rule, instead), text).slice(0, 2000)

const present = <T extends object>(value: T) => Object.fromEntries(Object.entries(value).filter(([, entry]) => entry !== undefined)) as T

/** Takes over a short list instead of removing a long one. What the library adds one day stays here. */
export const bareEvent = (event: Partial<ErrorEvent> & Record<string, unknown>): ErrorEvent =>
  present({
    type: undefined,
    event_id: event.event_id,
    level: event.level,
    platform: event.platform,
    timestamp: event.timestamp,
    environment: event.environment,
    release: event.release,
    tags: Object.fromEntries((["area", "route"] as const).flatMap((name) => (typeof event.tags?.[name] === "string" ? [[name, withoutPersons(event.tags[name] as string)]] : []))),
    exception: {
      values: (event.exception?.values ?? []).map(({ type, value, stacktrace }) => ({
        type,
        value: withoutPersons(value ?? ""),
        stacktrace: { frames: (stacktrace?.frames ?? []).map((frame) => present({ filename: frame.filename?.replace(/\?.*$/, ""), function: frame.function, lineno: frame.lineno, colno: frame.colno, in_app: frame.in_app, module: frame.module, pre_context: frame.pre_context, context_line: frame.context_line, post_context: frame.post_context })) },
      })),
    },
  }) as ErrorEvent

/** Called once at the start of the server. */
export const startErrorReports = async (env: Record<string, string | undefined> = settingsEnv()) => {
  const dsn = env.SENTRY_DSN?.trim()
  if (!dsn) return false
  const Sentry = await import("@sentry/node")
  Sentry.initWithoutDefaultIntegrations({
    dsn,
    environment: env.SENTRY_ENVIRONMENT?.trim() || env.NODE_ENV,
    release: env.npm_package_version ? `website@${env.npm_package_version}` : undefined,
    // Only errors: no traces, no sessions, no requests, nothing that watches fetch or the database.
    integrations: [Sentry.linkedErrorsIntegration(), Sentry.dedupeIntegration(), Sentry.contextLinesIntegration()],
    enableOpenTelemetrySetup: false,
    maxBreadcrumbs: 0,
    sendClientReports: false,
    dataCollection: { userInfo: false, cookies: false, httpHeaders: false, httpBodies: [], urlQueryParams: false, databaseQueryData: false, queues: false, stackFrameVariables: false, graphQL: { document: false, variables: false }, genAI: { inputs: false, outputs: false }, mcp: { inputs: false, outputs: false } },
    beforeSend: (event) => bareEvent(event as unknown as Record<string, unknown>),
  })
  setReporter((error, tags) => void Sentry.captureException(error, { tags }))
  return true
}
