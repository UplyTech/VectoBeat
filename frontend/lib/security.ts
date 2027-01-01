import { buildContentSecurityPolicy } from "./csp.mjs"

// Security Headers
export const getSecurityHeaders = () => {
  return {
    "X-Content-Type-Options": "nosniff",
    // Same values as the site-wide headers in next.config.mjs, so a response
    // carrying both does not end up with two differing policies.
    "X-Frame-Options": "SAMEORIGIN",
    "X-XSS-Protection": "1; mode=block",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "geolocation=(), microphone=(), camera=()",
    "Content-Security-Policy": buildContentSecurityPolicy(process.env),
  }
}
