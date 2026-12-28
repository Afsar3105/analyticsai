
import { NextResponse } from "next/server";
import { Pool, type PoolConfig } from "pg";

import { createSupabaseServerClient } from "@/lib/supabase/supabase-server";
import { createSupabaseAdminClient } from "@/lib/supabase/supabase-admin";

import {
  encryptConnectionString,
  ENCRYPTION_KEY_VERSION,
} from "@/lib/security/connection-encryption";

import { checkConnectionRateLimit } from "@/lib/security/rate-limiter";
import { resolvePublicDatabaseHost } from "@/lib/security/host-validation";

interface SaveConnectionInput {
  name: string;
  mode: "fields" | "url";
  host?: string;
  port?: number;
  database?: string;
  username?: string;
  password?: string;
  ssl?: boolean;
  connectionString?: string;
}

interface ValidatedConnectionConfig {
  config: PoolConfig;
}

/**
 * Creates a TLS configuration.
 *
 * For DNS hostnames, the original hostname is retained
 * for TLS certificate verification and SNI.
 *
 * For direct IP addresses, certificate IP SAN verification
 * is used without overriding the servername.
 */
function createSslConfig(
  tlsServername?: string
): NonNullable<PoolConfig["ssl"]> {
  return tlsServername
    ? {
        rejectUnauthorized: true,
        servername: tlsServername,
      }
    : {
        rejectUnauthorized: true,
      };
}

/**
 * Builds a validated PostgreSQL connection configuration.
 *
 * Both connection modes resolve and validate their host
 * before creating a PostgreSQL connection pool.
 */
async function buildConnectionConfig(
  body: SaveConnectionInput
): Promise<ValidatedConnectionConfig> {
  // Connection URL mode.
  if (body.mode === "url") {
    if (!body.connectionString?.trim()) {
      throw new Error("Enter your PostgreSQL connection string.");
    }

    let parsedUrl: URL;

    try {
      parsedUrl = new URL(body.connectionString.trim());
    } catch {
      throw new Error("Enter a valid PostgreSQL connection string.");
    }

    if (
      parsedUrl.protocol !== "postgres:" &&
      parsedUrl.protocol !== "postgresql:"
    ) {
      throw new Error("Only PostgreSQL connections are supported.");
    }

    if (!parsedUrl.hostname) {
      throw new Error("Enter a valid PostgreSQL connection string.");
    }

    const validatedHost = await resolvePublicDatabaseHost(
      parsedUrl.hostname
    );

    const port = parsedUrl.port
      ? Number(parsedUrl.port)
      : 5432;

    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      throw new Error("Enter a valid port between 1 and 65535.");
    }

    let username: string;
    let password: string;
    let database: string;

    try {
      username = decodeURIComponent(parsedUrl.username);
      password = decodeURIComponent(parsedUrl.password);
      database = decodeURIComponent(
        parsedUrl.pathname.replace(/^\/+/, "")
      );
    } catch {
      throw new Error("Enter a valid PostgreSQL connection string.");
    }

    if (!username || !database) {
      throw new Error("Enter a valid PostgreSQL connection string.");
    }

    const sslMode = parsedUrl.searchParams.get("sslmode");

    const ssl =
      sslMode === "disable"
        ? false
        : createSslConfig(validatedHost.tlsServername);

    return {
      config: {
        host: validatedHost.address,
        port,
        database,
        user: username,
        password,
        ssl,
        application_name: "AnalyticsAI",
        max: 1,
        connectionTimeoutMillis: 10_000,
        idleTimeoutMillis: 1_000,
      },
    };
  }

  // Individual fields mode.
  const host = body.host?.trim();
  const database = body.database?.trim();
  const username = body.username?.trim();
  const password = body.password;

  if (!host || !database || !username || !password) {
    throw new Error("Please fill in all required connection fields.");
  }

  const port = Number(body.port ?? 5432);

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("Enter a valid port between 1 and 65535.");
  }

  const validatedHost = await resolvePublicDatabaseHost(host);

  return {
    config: {
      host: validatedHost.address,
      port,
      database,
      user: username,
      password,
      ssl:
        body.ssl === false
          ? false
          : createSslConfig(validatedHost.tlsServername),
      application_name: "AnalyticsAI",
      max: 1,
      connectionTimeoutMillis: 10_000,
      idleTimeoutMillis: 1_000,
    },
  };
}

export async function POST(request: Request) {
  // Keep production access disabled until network protections are complete.
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json(
      {
        success: false,
        message: "Not found",
      },
      { status: 404 }
    );
  }

  let pool: Pool | undefined;

  try {
    // Step 1: Verify the current user.
    const supabase = await createSupabaseServerClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        {
          success: false,
          message: "Please sign in to save a database connection.",
        },
        { status: 401 }
      );
    }

    // Step 2: Enforce the per-user save rate limit.
    let rateLimit;

    try {
      rateLimit = await checkConnectionRateLimit(user.id, "save");
    } catch {
      console.error("Connection save rate limiter unavailable.");

      return NextResponse.json(
        {
          success: false,
          message:
            "Saving connections is temporarily unavailable. Please try again later.",
        },
        { status: 503 }
      );
    }

    if (!rateLimit.success) {
      const retryAfter = Math.max(
        1,
        Math.ceil((rateLimit.reset - Date.now()) / 1000)
      );

      return NextResponse.json(
        {
          success: false,
          message:
            "Too many save attempts. Please try again in a minute.",
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(retryAfter),
          },
        }
      );
    }

    // Step 3: Validate the submitted details.
    const body = (await request.json()) as SaveConnectionInput;

    const name = body.name?.trim();

    if (!name || name.length > 100) {
      return NextResponse.json(
        {
          success: false,
          message: "Enter a connection name (maximum 100 characters).",
        },
        { status: 400 }
      );
    }

    if (body.mode !== "fields" && body.mode !== "url") {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid connection mode.",
        },
        { status: 400 }
      );
    }

    // Step 4: Validate and test the connection.
    const { config } = await buildConnectionConfig(body);

    pool = new Pool(config);

    const result = await pool.query<{
      database_name: string;
      role_name: string;
    }>(
      `SELECT current_database() AS database_name,
              current_user AS role_name`
    );

    const databaseName = result.rows[0].database_name;

    // Step 5: Encrypt the complete connection configuration.
    const encrypted = encryptConnectionString(
      JSON.stringify({
        mode: body.mode,
        host: body.host,
        port: body.port,
        database: body.database,
        username: body.username,
        password: body.password,
        ssl: body.ssl,
        connectionString: body.connectionString,
      })
    );

    // Step 6: Derive safe display metadata.
    let host: string | null = null;
    let port: number | null = null;
    let sslEnabled = true;

    if (body.mode === "fields") {
      host = body.host?.trim() ?? null;
      port = Number(body.port ?? 5432);
      sslEnabled = body.ssl !== false;
    } else {
      const parsedUrl = new URL(body.connectionString!.trim());

      host = parsedUrl.hostname;
      port = Number(parsedUrl.port || 5432);

      sslEnabled =
        parsedUrl.searchParams.get("sslmode") !== "disable";
    }

    // Step 7: Save through the server-only admin client.
    const admin = createSupabaseAdminClient();

    const { data, error } = await admin
      .from("data_sources")
      .insert({
        user_id: user.id,
        name,
        database_type: "postgres",
        host,
        port,
        database_name: databaseName,
        ssl_enabled: sslEnabled,
        connection_ciphertext: encrypted.ciphertext,
        connection_iv: encrypted.iv,
        connection_auth_tag: encrypted.authTag,
        encryption_key_version: ENCRYPTION_KEY_VERSION,
        status: "active",
        last_tested_at: new Date().toISOString(),
      })
      .select(
        "id, name, database_type, host, port, database_name, status, created_at"
      )
      .single();

    if (error) {
      throw new Error("Could not save the database connection.");
    }

    return NextResponse.json({
      success: true,
      message: "Database connection saved successfully.",
      connection: data,
      role: result.rows[0].role_name,
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Could not save the database connection.";

    const safeErrors = [
      "Enter your PostgreSQL connection string.",
      "Enter a valid PostgreSQL connection string.",
      "Only PostgreSQL connections are supported.",
      "This database host is not allowed.",
      "Could not resolve the database hostname.",
      "Please fill in all required connection fields.",
      "Enter a valid port between 1 and 65535.",
    ];

    const isValidationError = safeErrors.includes(message);

    console.error(
      "External PostgreSQL connection save failed:",
      error instanceof Error ? error.name : "Unknown error"
    );

    return NextResponse.json(
      {
        success: false,
        message: isValidationError
          ? message
          : "Could not save the connection. Please check your connection details and try again.",
      },
      { status: isValidationError ? 400 : 500 }
    );
  } finally {
    if (pool) {
      await pool.end().catch(() => undefined);
    }
  }
}
