
import "server-only";

import { Pool } from "pg";

export type DatabaseTarget = "demo" | "test";

const DATABASE_ENV_KEYS: Record<DatabaseTarget, string> = {
  demo: "ANALYTICS_DEMO_DATABASE_URL",
  test: "ANALYTICS_TEST_DATABASE_URL",
};

type PoolCache = Partial<Record<DatabaseTarget, Pool>>;

declare global {
  var analyticsAIPools: PoolCache | undefined;
}

const poolCache = (globalThis.analyticsAIPools ??= {});

export function getPostgresPool(target: DatabaseTarget): Pool {
  const existingPool = poolCache[target];

  if (existingPool) {
    return existingPool;
  }

  const envKey = DATABASE_ENV_KEYS[target];
  const connectionString = process.env[envKey];

  if (!connectionString) {
    throw new Error(`Missing environment variable: ${envKey}`);
  }

  const pool = new Pool({
    connectionString,
    max: 5,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  });

  poolCache[target] = pool;

  return pool;
}
