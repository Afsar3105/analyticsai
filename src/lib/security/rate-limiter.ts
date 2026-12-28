
import { createHash } from "node:crypto";

import { Redis } from "@upstash/redis";
import { Ratelimit } from "@upstash/ratelimit";

type ConnectionAction = "test-connection" | "save";
type AnalystAudience = "user" | "guest";

type RateLimitAction =
  | ConnectionAction
  | "analyst-user"
  | "analyst-guest";

const limits: Record<RateLimitAction, number> = {
  "test-connection": 5,
  save: 3,
  "analyst-user": 10,
  "analyst-guest": 5,
};

let redis: Redis | null = null;

const limiters = new Map<RateLimitAction, Ratelimit>();

function getRedis(): Redis {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (!url || !token) {
    throw new Error("Rate limiting is not configured.");
  }

  if (!redis) {
    redis = new Redis({ url, token });
  }

  return redis;
}

function getLimiter(action: RateLimitAction): Ratelimit {
  const existingLimiter = limiters.get(action);

  if (existingLimiter) {
    return existingLimiter;
  }

  const limiter = new Ratelimit({
    redis: getRedis(),
    limiter: Ratelimit.slidingWindow(limits[action], "1 m"),
    prefix: `analyticsai:${action}`,
  });

  limiters.set(action, limiter);

  return limiter;
}

function hashIdentifier(identifier: string): string {
  return createHash("sha256")
    .update(identifier)
    .digest("hex");
}

async function checkRateLimit(
  identifier: string,
  action: RateLimitAction
) {
  if (
    typeof identifier !== "string" ||
    !identifier.trim() ||
    identifier.length > 256
  ) {
    throw new Error("A valid rate-limit identifier is required.");
  }

  const limiter = getLimiter(action);

  return limiter.limit(hashIdentifier(identifier));
}

/**
 * Rate limits database connection operations.
 * Existing connection routes can continue using this function.
 */
export async function checkConnectionRateLimit(
  userId: string,
  action: ConnectionAction
) {
  return checkRateLimit(userId, action);
}

/**
 * Rate limits AI analysis separately for signed-in users and guests.
 */
export async function checkAnalystRateLimit(
  identifier: string,
  audience: AnalystAudience
) {
  const action: RateLimitAction =
    audience === "user" ? "analyst-user" : "analyst-guest";

  return checkRateLimit(identifier, action);
}
