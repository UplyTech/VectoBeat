import { Redis } from "ioredis"
import { RateLimiterMemory, RateLimiterRedis } from "rate-limiter-flexible"
import { redisOptionsFromEnv } from "./redis-options"

const { url, options } = redisOptionsFromEnv()
// Without any setting: the name the database stack gives it.
const redisClient = url ? new Redis(url, options) : new Redis({ ...options, host: process.env.REDIS_HOST || "redis" })
// The connection retries by itself. Without a listener every attempt fills the log.
redisClient.on("error", () => undefined)

/** The same connection for the few other things that several instances have to agree on. */
export const sharedRedis = redisClient

export const rateLimiter = new RateLimiterRedis({
  storeClient: redisClient,
  keyPrefix: "middleware",
  points: 20, // 20 requests
  duration: 1, // per 1 second by IP
})

export const apiRateLimiter = new RateLimiterRedis({
  storeClient: redisClient,
  keyPrefix: "api_limit",
  points: 100, // 100 requests
  duration: 60, // per 60 seconds by Token/IP
  // Counts in this process while Redis is away.
  insuranceLimiter: new RateLimiterMemory({ points: 100, duration: 60 }),
})
