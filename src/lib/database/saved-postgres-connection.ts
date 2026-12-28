import "server-only";

import { Pool, type PoolConfig } from "pg";

import { createSupabaseAdminClient } from "@/lib/supabase/supabase-admin";
import { decryptConnectionString } from "@/lib/security/connection-encryption";
import { resolvePublicDatabaseHost } from "@/lib/security/host-validation";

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

interface ParsedConnectionDetails {
  host: string;
  port: number;
  database: string;
  username: string;
  password: string;
  ssl: boolean;
}

type SavedPoolCache = Map<string, Pool>;

declare global {
  var analyticsAISavedPools: SavedPoolCache | undefined;
}

const poolCache = (globalThis.analyticsAISavedPools ??= new Map());

function createSslConfig(tlsServername?: string) {
  return {
    rejectUnauthorized: true,
    ...(tlsServername ? { servername: tlsServername } : {}),
  };
}

/**
 * Parses and validates a saved PostgreSQL connection URL.
 */
function parseConnectionUrl(
  connectionString: string
): ParsedConnectionDetails {
  let parsedUrl: URL;

  try {
    parsedUrl = new URL(connectionString);
  } catch {
    throw new Error("Saved connection URL is invalid.");
  }

  if (
    parsedUrl.protocol !== "postgres:" &&
    parsedUrl.protocol !== "postgresql:"
  ) {
    throw new Error("Only PostgreSQL connections are supported.");
  }

  if (parsedUrl.hash) {
    throw new Error("Connection URL fragments are not supported.");
  }

  // Only sslmode is supported as a URL query parameter.
  for (const key of parsedUrl.searchParams.keys()) {
    if (key.toLowerCase() !== "sslmode") {
      throw new Error(
        "The saved connection URL contains an unsupported parameter."
      );
    }
  }

  const sslModes = parsedUrl.searchParams.getAll("sslmode");

  if (sslModes.length > 1) {
    throw new Error("The saved connection URL has an invalid SSL setting.");
  }

  const sslMode = sslModes[0]?.toLowerCase();

  const supportedSslModes = [
    "disable",
    "allow",
    "prefer",
    "require",
    "verify-ca",
    "verify-full",
  ];

  if (sslMode && !supportedSslModes.includes(sslMode)) {
    throw new Error("The saved connection URL has an unsupported SSL mode.");
  }

  let username: string;
  let password: string;
  let database: string;

  try {
    username = decodeURIComponent(parsedUrl.username);
    password = decodeURIComponent(parsedUrl.password);
    database = decodeURIComponent(parsedUrl.pathname.replace(/^\/+/, ""));
  } catch {
    throw new Error("Saved database connection details are invalid.");
  }

  const port = parsedUrl.port
    ? Number(parsedUrl.port)
    : 5432;

  if (
    !parsedUrl.hostname ||
    !username.trim() ||
    !database.trim() ||
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535
  ) {
    throw new Error("Saved database connection details are invalid.");
  }

  return {
    host: parsedUrl.hostname,
    port,
    database,
    username,
    password,
    ssl: sslMode !== "disable",
  };
}

/**
 * Builds a safe PostgreSQL pool configuration.
 *
 * The hostname is resolved and validated before the pool is created.
 * The pool connects to the validated IP instead of resolving the
 * original hostname again.
 */
async function buildPoolConfig(
  config: SavedConnectionConfig
): Promise<PoolConfig> {
  const commonOptions = {
    max: 5,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
    application_name: "AnalyticsAI",
  };

  let details: ParsedConnectionDetails;

  if (config.mode === "url") {
    if (!config.connectionString?.trim()) {
      throw new Error("Saved connection URL is missing.");
    }

    details = parseConnectionUrl(config.connectionString);
  } else if (config.mode === "fields") {
    if (
      !config.host?.trim() ||
      !config.database?.trim() ||
      !config.username?.trim() ||
      typeof config.password !== "string" ||
      !Number.isInteger(config.port) ||
      !config.port ||
      config.port < 1 ||
      config.port > 65535 ||
      typeof config.ssl !== "boolean"
    ) {
      throw new Error("Saved database connection details are invalid.");
    }

    details = {
      host: config.host,
      port: config.port,
      database: config.database,
      username: config.username,
      password: config.password,
      ssl: config.ssl,
    };
  } else {
    throw new Error("Saved database connection mode is invalid.");
  }

  // Resolve and validate the host again when creating the pool.
  const validatedHost = await resolvePublicDatabaseHost(details.host);

  return {
    ...commonOptions,
    host: validatedHost.address,
    port: details.port,
    database: details.database,
    user: details.username,
    password: details.password,
    ssl: details.ssl
      ? createSslConfig(validatedHost.tlsServername)
      : false,
  };
}

export async function getSavedPostgresPool(
  userId: string,
  connectionId: string
): Promise<Pool> {
  const admin = createSupabaseAdminClient();

  // Verify ownership and connection status before using a cached pool.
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

  if (connection.database_type !== "postgres") {
    throw new Error("This database type is not supported yet.");
  }

  if (connection.status !== "active") {
    throw new Error("This database connection is not active.");
  }

  if (connection.encryption_key_version !== 1) {
    throw new Error("Unsupported connection encryption version.");
  }

  // Reuse a pool only after ownership and status verification.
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
  } catch {
    throw new Error("Saved database connection data is invalid.");
  }

  // Host validation happens inside this function before pool creation.
  const poolConfig = await buildPoolConfig(config);

  const pool = new Pool(poolConfig);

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