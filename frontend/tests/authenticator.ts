/** The app on the phone, for tests. */
import { createGuardrails, generateSecret, generateSync } from "otplib"

const guardrails = createGuardrails({ MIN_SECRET_BYTES: 10 })
const at = (epoch: () => number) => ({
  generate: (secret: string) => generateSync({ secret, epoch: Math.floor(epoch() / 1000), guardrails }),
})

export const authenticator = {
  generateSecret: () => generateSecret(),
  ...at(() => Date.now()),
  clone: ({ epoch }: { epoch: number }) => at(() => epoch),
}
