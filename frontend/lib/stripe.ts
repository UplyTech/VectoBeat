import Stripe from "stripe"
import { setting } from "./settings"

let made: { key: string; client: Stripe } | null = null

/** The client for the present key, with the API version that belongs to the package. A new key from the Control Panel counts with the next request. */
const clientNow = (): Stripe => {
  const key = setting("STRIPE_SECRET_KEY")
  if (!key) throw new Error("STRIPE_SECRET_KEY is not set")
  if (made?.key !== key) {
    made = {
      key,
      client: new Stripe(key, {
        appInfo: {
          name: "VectoBeat",
          version: process.env.NEXT_PUBLIC_APP_VERSION || "2.3.4",
        },
        typescript: true,
      }),
    }
  }
  return made.client
}

export const stripe = new Proxy({} as Stripe, {
  get: (_target, name) => Reflect.get(clientNow(), name),
  set: (_target, name, value) => Reflect.set(clientNow(), name, value),
  has: (_target, name) => Reflect.has(clientNow(), name),
})
