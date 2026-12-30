/** Only the part we use (lib/push/send.ts). The package brings no types. */
declare module "web-push" {
  type Subscription = { endpoint: string; keys: { p256dh: string; auth: string } }
  type Options = { TTL?: number; timeout?: number; vapidDetails?: { subject: string; publicKey: string; privateKey: string } }
  const webPush: {
    sendNotification: (_to: Subscription, _payload: string, _options?: Options) => Promise<unknown>
    generateRequestDetails: (_to: Subscription, _payload: string, _options?: Options) => { method: string; headers: Record<string, string | number>; body: Buffer; endpoint: string }
    generateVAPIDKeys: () => { publicKey: string; privateKey: string }
  }
  export default webPush
}
