import { PROVIDER, SUPPORT_EMAIL } from "../legal/company"
import { askUplytech, UplytechError, type ClientDeps, type Trouble } from "./client"
import { PRODUCT, uplytech, type UplytechConfig } from "./config"
import { sharedStore, type Store } from "./store"
import { settingsEnv } from "../settings"

/**
 * Company data and the release of paid plans, read from UplyTech if that is switched on.
 * What VectoBeat has itself stays: only facts that are still open here are filled in, and
 * UplyTech decides about sales only while PAYMENTS_ENABLED is empty (lib/payments.ts).
 */
const KEPT_MS = 24 * 3_600_000
type Env = Record<string, string | undefined>
export type Issuer = { at: number; name: string; street: string; postalCity: string; email: string; vatId: string; noticeDe: string; noticeEn: string }
export type Sales = { at: number; allowed: boolean }
type Known = { issuer: Issuer | null; sales: Sales | null; trouble: Trouble | null }

// Pages and the timer are bundled apart from each other, so they meet here.
const shared = globalThis as typeof globalThis & { __vectobeatUplytech?: Known }
const known = (): Known => (shared.__vectobeatUplytech ??= { issuer: null, sales: null, trouble: null })
export const forgetCompany = () => {
  shared.__vectobeatUplytech = undefined
}

/** Goes into legal texts, so it must not bring links or markers along. */
const plain = (value: unknown, longest = 200) => (typeof value === "string" ? value.replace(/[[\]*<>\r\n]/g, " ").replace(/\s+/g, " ").trim().slice(0, longest) : "")

const readIssuer = (body: any, at: number): Issuer | null => {
  const name = plain(body?.legal_name)
  if (!name) return null
  return {
    at,
    name,
    street: plain(body.address?.street),
    postalCity: [plain(body.address?.postal_code, 12), plain(body.address?.city)].filter(Boolean).join(" "),
    email: plain(body.contact?.email),
    vatId: plain(body.vat?.vat_id, 30),
    noticeDe: plain(body.vat?.notice_text, 300),
    noticeEn: plain(body.vat?.notice_text_en, 300),
  }
}

type Deps = { config?: UplytechConfig | null; client?: ClientDeps; store?: Store; now?: () => number }
const ISSUER = "company:issuer"
const SALES = "company:sales"

/** Asks again and keeps the last answer when nobody replies. Started from lib/uplytech/start.ts. */
export const refreshCompany = async (deps: Deps = {}): Promise<Trouble | null> => {
  const config = deps.config === undefined ? uplytech() : deps.config
  const { store = sharedStore, now = Date.now } = deps
  const mine = known()
  if (!config?.companyData) mine.issuer = null
  if (!config?.sales) mine.sales = null
  if (!config) return null
  const read = async <R extends { at: number }>(key: string, path: string, name: string, understand: (_body: unknown) => R | null, last: R | null): Promise<R | null> => {
    try {
      const fresh = understand(await askUplytech({ name, path, open: true, reads: true }, { ...deps.client, store, config }))
      if (!fresh) throw new UplytechError("not_accepted")
      await store.set(key, JSON.stringify(fresh), KEPT_MS / 1000)
      return fresh
    } catch (error) {
      trouble = error instanceof UplytechError ? error.code : "away"
      const stored = last ?? (JSON.parse((await store.get(key)) ?? "null") as R | null)
      return stored && now() - stored.at < KEPT_MS ? stored : null
    }
  }
  let trouble: Trouble | null = null
  if (config.companyData) mine.issuer = await read(ISSUER, "/api/v1/public/legal/issuer", "company", (body) => readIssuer(body, now()), mine.issuer)
  if (config.sales) {
    mine.sales = await read(SALES, `/api/v1/public/billing/readiness?product=${PRODUCT}`, "sales", (body) => {
      const allowed = (body as { paid_plans_allowed?: unknown } | null)?.paid_plans_allowed
      return typeof allowed === "boolean" ? { at: now(), allowed } : null
    }, mine.sales)
  }
  mine.trouble = trouble
  return trouble
}

/** Whether UplyTech lets plans be sold. Without a fresh answer of the last day: no. */
export const centralSales = (env: Env = settingsEnv(), now = Date.now()): boolean => {
  const { sales } = known()
  return Boolean(sales?.allowed && now - sales.at < KEPT_MS && uplytech(env)?.sales)
}

const issuerNow = (env: Env, now: number) => {
  const { issuer } = known()
  return issuer && now - issuer.at < KEPT_MS && uplytech(env)?.companyData ? issuer : null
}

/** The tax line of the legal notice: ours, or what UplyTech says as long as ours is open. */
export const vatLine = (own: string, language: "de" | "en", env: Env = settingsEnv(), now = Date.now()): string => {
  if (!own.startsWith("[[OFFEN")) return own
  const issuer = issuerNow(env, now)
  if (!issuer) return own
  const notice = language === "de" ? issuer.noticeDe : issuer.noticeEn
  const id = issuer.vatId && (language === "de" ? `Umsatzsteuer-Identifikationsnummer: ${issuer.vatId}` : `VAT ID: ${issuer.vatId}`)
  return [id, notice].filter(Boolean).join("\n") || own
}

export type CompanyState = { issuerAt: string | null; differs: Array<"name" | "street" | "city" | "email">; sales: { allowed: boolean; at: string } | null; trouble: Trouble | null }
export const companyState = (env: Env = settingsEnv(), now = Date.now()): CompanyState => {
  const issuer = issuerNow(env, now)
  const { sales, trouble } = known()
  const other = (theirs: string, ours: string) => Boolean(theirs) && theirs.toLowerCase() !== ours.toLowerCase()
  return {
    issuerAt: issuer ? new Date(issuer.at).toISOString() : null,
    differs: issuer
      ? [
          ...(other(issuer.name, PROVIDER.name) ? (["name"] as const) : []),
          ...(other(issuer.street, PROVIDER.street) ? (["street"] as const) : []),
          ...(other(issuer.postalCity, PROVIDER.postalCity) ? (["city"] as const) : []),
          ...(other(issuer.email, SUPPORT_EMAIL) ? (["email"] as const) : []),
        ]
      : [],
    sales: sales && now - sales.at < KEPT_MS ? { allowed: sales.allowed, at: new Date(sales.at).toISOString() } : null,
    trouble,
  }
}
