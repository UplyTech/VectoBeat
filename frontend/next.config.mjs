import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { buildContentSecurityPolicy } from "./lib/csp.mjs"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const planCapabilitiesAbsolute =
  [path.resolve(__dirname, "../plan-capabilities.json"), path.resolve(__dirname, "./plan-capabilities.json")].find(
    (candidate) => fs.existsSync(candidate)
  ) ??
  (() => {
    throw new Error("plan-capabilities.json is missing. Add it to the repository or Docker image.")
  })()

const planCapabilitiesData = JSON.parse(fs.readFileSync(planCapabilitiesAbsolute, "utf-8"))
const packageJson = JSON.parse(fs.readFileSync(path.resolve(__dirname, "./package.json"), "utf-8"))

/** @type {import('next').NextConfig} */
const securityHeaders = [
  {
    key: "Content-Security-Policy",
    value: buildContentSecurityPolicy(process.env),
  },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-XSS-Protection", value: "1; mode=block" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "geolocation=(), microphone=(), camera=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
]

const nextConfig = {
  output: "standalone",
  poweredByHeader: false,
  typescript: {
    // ignoreBuildErrors: true, // Removed for type safety
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "cdn.discordapp.com",
        port: "",
        pathname: "/avatars/**",
      },
      {
        protocol: "https",
        hostname: "cdn.discordapp.com",
        port: "",
        pathname: "/embed/**",
      },
      {
        protocol: "https",
        hostname: "images.discordapp.net",
        port: "",
        pathname: "/**",
      },
    ],
  },
  experimental: {
    externalDir: true,
  },
  turbopack: {
    root: __dirname,
  },
  env: {
    NEXT_PUBLIC_PLAN_CAPABILITIES: JSON.stringify(planCapabilitiesData),
    NEXT_PUBLIC_APP_VERSION: packageJson.version,
  },
  // Issue #55: EULA and SLA were folded into the terms, the partner page became
  // "Technik, die wir nutzen". Old links keep working.
  async redirects() {
    return [
      { source: "/eula", destination: "/terms#nutzungsrechte", statusCode: 301 },
      { source: "/sla", destination: "/terms#verfuegbarkeit", statusCode: 301 },
      { source: "/partners", destination: "/technik", statusCode: 301 },
    ]
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
      {
        // Pictures, sounds and films: a day from the browser's own store, then checked in the background.
        source: "/:folder(3d|audio|demo|film|images|partners|shots)/:file*",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
      },
    ]
  },
}

export default nextConfig
