
import "server-only";

import { Pool, type PoolConfig } from "pg";

import { createSupabaseAdminClient } from "@/lib/supabase/supabase-admin";

import { decryptConnectionString } from "@/lib/security/connection-encryption";

interface SavedConnectionConfig {
  mode: "fields" | "url";
  host?: string;
  port?: number;
  database?: string;
  username?: string;
  password?: string;
  ssl?: boolean;
  connectionString?: string;
}

interface SavedConnectionRecord {
  id: string;
  name: string;
  database_name: string;
  host: string;
  database_type: string;
  status: string;
  connection_ciphertext: string;
  connection_iv: string;
  connection_auth_tag: string;
  encryption_key_version: number;
}

type SavedPoolCache = Map<string, Pool>;

declare global {
  var analyticsAISavedPools: SavedPoolCache | undefined;
}

const poolCache = (globalThis.analyticsAISavedPools ??= new Map());

function buildPoolConfig(
  config: SavedConnectionConfig
): PoolConfig {
  const commonOptions = {
    max: 5,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  };

  if (config.mode === "url") {
    if (!config.connectionString?.trim()) {
      throw new Error("Saved connection URL is missing.");
    }

    let parsedUrl: URL;

    try {
      parsedUrl = new URL(config.connectionString);
    } catch {
      throw new Error("Saved connection URL is invalid.");
    }

    if (
      parsedUrl.protocol !== "postgres:" &&
      parsedUrl.protocol !== "postgresql:"
    ) {
      throw new Error("Only PostgreSQL connections are supported.");
    }

    const sslMode = parsedUrl.searchParams
      .get("sslmode")
      ?.toLowerCase();

    return {
      ...commonOptions,
      connectionString: config.connectionString,
      ssl:
        sslMode === "disable"
          ? false
          : { rejectUnauthorized: true },
    };
  }

  if (
    config.mode !== "fields" ||
    !config.host?.trim() ||
    !config.database?.trim() ||
    !config.username?.trim() ||
    typeof config.password !== "string" ||
    !Number.isInteger(config.port) ||
    !config.port ||
    config.port < 1 ||
    config.port > 65535
  ) {
    throw new Error("Saved database connection details are invalid.");
  }

  return {
    ...commonOptions,
    host: config.host,
    port: config.port,
    database: config.database,
    user: config.username,
    password: config.password,
    ssl: config.ssl
      ? { rejectUnauthorized: true }
      : false,
  };
}

export async function getSavedPostgresPool(
  userId: string,
  connectionId: string
): Promise<Pool> {
  const admin = createSupabaseAdminClient();

  // Always verify ownership and status before returning a cached pool.
  const { data, error } = await admin
    .from("data_sources")
    .select(
      "id, name, database_name, host, database_type, status, connection_ciphertext, connection_iv, connection_auth_tag, encryption_key_version"
    )
    .eq("id", connectionId)
    .eq("user_id", userId)
    .maybeSingle();

  if (error || !data) {
    throw new Error("Saved database connection was not found.");
  }

  const connection = data as SavedConnectionRecord;

  console.log("SAVED CONNECTION RESOLVED:", {
    id: connection.id,
    name: connection.name,
    database: connection.database_name,
    host: connection.host,
  });
  
  console.log(
    "SAVED POOL CACHE HIT:",
    poolCache.has(connectionId)
  );

  if (connection.database_type !== "postgres") {
    throw new Error("This database type is not supported yet.");
  }

  if (connection.status !== "active") {
    throw new Error("This database connection is not active.");
  }

  if (connection.encryption_key_version !== 1) {
    throw new Error("Unsupported connection encryption version.");
  }

  // Reuse an existing pool only after ownership verification.
  const existingPool = poolCache.get(connectionId);

  if (existingPool) {
    return existingPool;
  }

  // Decrypt credentials exclusively on the server.
  const decrypted = decryptConnectionString({
    ciphertext: connection.connection_ciphertext,
    iv: connection.connection_iv,
    authTag: connection.connection_auth_tag,
  });

  let config: SavedConnectionConfig;

  try {
    config = JSON.parse(decrypted) as SavedConnectionConfig;

    console.log("DECRYPTED CONNECTION TARGET:", {
      mode: config.mode,
      host:
        config.mode === "url"
          ? (() => {
              try {
                return new URL(config.connectionString!).hostname;
              } catch {
                return "Invalid URL";
              }
            })()
          : config.host,
      database:
        config.mode === "url"
          ? (() => {
              try {
                return new URL(config.connectionString!).pathname;
              } catch {
                return "Invalid URL";
              }
            })()
          : config.database,
    });
    
  } catch {
    throw new Error("Saved database connection data is invalid.");
  }

  const pool = new Pool(buildPoolConfig(config));

  pool.on("error", () => {
    console.error(
      "An unexpected error occurred in a saved database pool."
    );
  });

  poolCache.set(connectionId, pool);

  return pool;
}

export async function closeSavedPostgresPool(
  connectionId: string
): Promise<void> {
  const pool = poolCache.get(connectionId);

  if (!pool) {
    return;
  }

  poolCache.delete(connectionId);

  await pool.end();
}
