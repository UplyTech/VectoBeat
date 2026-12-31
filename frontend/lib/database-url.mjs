/**
 * DATABASE_URL as settings for the MySQL/MariaDB driver, for the website and scripts/migrate.mjs. The address
 * keeps the form it has always had, with the options that were understood before (connection_limit,
 * pool_timeout, connect_timeout, sslaccept, sslcert), so that no .env has to change.
 */
import { readFileSync } from "node:fs"

/** @param {string | null} value @param {number} fallback */
const milliseconds = (value, fallback) => {
  const wanted = Number(value)
  return value && Number.isFinite(wanted) && wanted > 0 ? Math.round(wanted * 1000) : fallback
}

/** @param {string} address @param {(file: string) => string} readCa */
export const databaseOptions = (address, readCa = (file) => readFileSync(file, "utf8")) => {
  let url
  try {
    url = new URL(address)
  } catch {
    // Never the address itself: it holds the password.
    throw new Error("DATABASE_URL is not a valid address (mysql://user:password@host:3306/name)")
  }
  if (!["mysql:", "mariadb:"].includes(url.protocol)) throw new Error("DATABASE_URL must start with mysql://")
  const query = url.searchParams
  const accept = query.get("sslaccept")
  const ca = query.get("sslcert")
  return {
    host: decodeURIComponent(url.hostname).replace(/^\[|\]$/g, ""),
    port: Number(url.port) || 3306,
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: decodeURIComponent(url.pathname.slice(1)),
    connectionLimit: Math.max(1, Number.parseInt(query.get("connection_limit") ?? "", 10) || 10),
    connectTimeout: milliseconds(query.get("connect_timeout"), 5000),
    acquireTimeout: milliseconds(query.get("pool_timeout"), 10000),
    // MySQL 8 without TLS (inside the Docker network) hands out the key the password is sealed with.
    allowPublicKeyRetrieval: true,
    ...(accept || ca ? { ssl: { rejectUnauthorized: accept !== "accept_invalid_certs", ...(ca ? { ca: readCa(ca) } : {}) } } : {}),
  }
}
