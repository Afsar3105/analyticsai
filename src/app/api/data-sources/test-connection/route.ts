
import { NextResponse } from "next/server";
import { Pool, type PoolConfig } from "pg";
import { createSupabaseServerClient } from "@/lib/supabase/supabase-server";
import { checkConnectionRateLimit } from "@/lib/security/rate-limiter";
import { resolvePublicDatabaseHost } from "@/lib/security/host-validation";

interface ConnectionInput {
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
 * Builds a secure PostgreSQL connection configuration.
 *
 * DNS hostnames are resolved and validated before connecting.
 * The validated IP is used as the connection destination.
 */
async function buildConnectionConfig(
  body: ConnectionInput
): Promise<ValidatedConnectionConfig> {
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
      throw new Error("Only PostgreSQL connection strings are supported.");
    }

    if (!parsedUrl.hostname) {
      throw new Error("Enter a valid PostgreSQL connection string.");
    }

    const host = parsedUrl.hostname;
    const validatedHost = await resolvePublicDatabaseHost(host);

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

  // Fields-based connection.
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
  let pool: Pool | undefined;

  try {
    // Step 1: Require an authenticated user.
    const supabase = await createSupabaseServerClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        {
          success: false,
          message: "Please sign in to test a database connection.",
        },
        { status: 401 }
      );
    }

    // Step 2: Enforce the per-user rate limit.
    let rateLimit;

    try {
      rateLimit = await checkConnectionRateLimit(
        user.id,
        "test-connection"
      );
    } catch {
      console.error("Connection test rate limiter unavailable.");

      return NextResponse.json(
        {
          success: false,
          message:
            "Connection testing is temporarily unavailable. Please try again later.",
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
            "Too many connection attempts. Please try again in a minute.",
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(retryAfter),
          },
        }
      );
    }

    // Step 3: Validate the submitted connection details.
    const body = (await request.json()) as ConnectionInput;

    if (body.mode !== "fields" && body.mode !== "url") {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid connection mode.",
        },
        { status: 400 }
      );
    }

    const { config } = await buildConnectionConfig(body);

    // Step 4: Test the PostgreSQL connection.
    pool = new Pool(config);

    const result = await pool.query<{
      database_name: string;
      role_name: string;
    }>(
      `SELECT current_database() AS database_name,
              current_user AS role_name`
    );

    const tablesResult = await pool.query<{
      table_name: string;
    }>(`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public'
        AND table_type = 'BASE TABLE'
      ORDER BY table_name
    `);

    return NextResponse.json({
      success: true,
      database: result.rows[0].database_name,
      role: result.rows[0].role_name,
      tables: tablesResult.rows.map((row) => row.table_name),
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Could not connect to the database.";

    const validationErrors = [
      "Enter your PostgreSQL connection string.",
      "Enter a valid PostgreSQL connection string.",
      "Only PostgreSQL connection strings are supported.",
      "This database host is not allowed.",
      "Could not resolve the database hostname.",
      "Please fill in all required connection fields.",
      "Enter a valid port between 1 and 65535.",
    ];

    const isValidationError = validationErrors.includes(message);

    console.error(
      "External PostgreSQL connection test failed:",
      error instanceof Error ? error.name : "Unknown error"
    );

    return NextResponse.json(
      {
        success: false,
        message: isValidationError
          ? message
          : "Connection failed. Check your host, credentials, database name, port, and SSL settings.",
      },
      { status: isValidationError ? 400 : 500 }
    );
  } finally {
    if (pool) {
      await pool.end().catch(() => undefined);
    }
  }
}
