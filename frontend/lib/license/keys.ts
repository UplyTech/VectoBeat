/** The public keys that prove that a licence comes from UplyTech. The bot has the same in src/licensing/keys.py. */
import type { Env } from "./identity"

/** Number of the key and the key itself, as the UplyTech API prints them. Public keys are no secret. */
export const BUILT_IN: Record<string, string> = {}

/** The built-in keys. Only as long as there are none, those of LICENSE_PUBLIC_KEYS (number:key, separated by commas). */
export const publicKeys = (env: Env, builtIn: Record<string, string> = BUILT_IN): Record<string, string> => {
  if (Object.keys(builtIn).length) return { ...builtIn }
  const pairs = (env.LICENSE_PUBLIC_KEYS ?? "").split(",").map((pair) => /^([\w-]{1,64}):([\w-]{40,64}=?)$/.exec(pair.trim()))
  return Object.fromEntries(pairs.flatMap((found) => (found ? [[found[1], found[2]]] : [])))
}
