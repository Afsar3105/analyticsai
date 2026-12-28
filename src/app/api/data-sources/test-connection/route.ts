
import { NextResponse } from "next/server";
import { isIP } from "node:net";
import { Pool, type PoolConfig } from "pg";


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

function isUnsafeHost(host: string): boolean {
  const normalized = host.trim().toLowerCase();

  if (
    !normalized ||
    normalized === "localhost" ||
    normalized.endsWith(".localhost") ||
    normalized.endsWith(".local") ||
    normalized === "0.0.0.0" ||
    normalized === "::"
  ) {
    return true;
  }

  const version = isIP(normalized);

  if (version === 4) {
    const parts = normalized.split(".").map(Number);
    const [a, b] = parts;

    return (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168)
    );
  }

  if (version === 6) {
    return (
      normalized === "::1" ||
      normalized.startsWith("fc") ||
      normalized.startsWith("fd") ||
      normalized.startsWith("fe80:")
    );
  }

  return false;
}

function buildConnectionConfig(body: ConnectionInput): PoolConfig {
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

    if (isUnsafeHost(parsedUrl.hostname)) {
      throw new Error("This database host is not allowed.");
    }

    return {
      connectionString: body.connectionString.trim(),
      max: 1,
      connectionTimeoutMillis: 10_000,
      idleTimeoutMillis: 1_000,
      ssl: parsedUrl.searchParams.get("sslmode") === "disable"
        ? false
        : { rejectUnauthorized: true },
    };
  }

  const host = body.host?.trim();
  const database = body.database?.trim();
  const username = body.username?.trim();
  const password = body.password;

  if (!host || !database || !username || !password) {
    throw new Error("Please fill in all required connection fields.");
  }

  if (isUnsafeHost(host)) {
    throw new Error("This database host is not allowed.");
  }

  const port = Number(body.port ?? 5432);

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("Enter a valid port between 1 and 65535.");
  }

  return {
    host,
    port,
    database,
    user: username,
    password,
    ssl: body.ssl === false ? false : { rejectUnauthorized: true },
    max: 1,
    connectionTimeoutMillis: 10_000,
    idleTimeoutMillis: 1_000,
  };
}

export async function POST(request: Request) {
  // This initial connection-testing API is development-only.
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json(
      { success: false, message: "Not found" },
      { status: 404 }
    );
  }

  let pool: Pool | undefined;

  try {
    const body = (await request.json()) as ConnectionInput;

    if (body.mode !== "fields" && body.mode !== "url") {
      return NextResponse.json(
        { success: false, message: "Invalid connection mode." },
        { status: 400 }
      );
    }

    const config = buildConnectionConfig(body);
    pool = new Pool(config);

    const result = await pool.query<{
      database_name: string;
      role_name: string;
    }>(
      `SELECT current_database() AS database_name,
              current_user AS role_name`
    );

    const tablesResult = await pool.query<{ table_name: string }>(`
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
      "Please fill in all required connection fields.",
      "Enter a valid port between 1 and 65535.",
    ];

    const isValidationError = validationErrors.includes(message);

    console.error("External PostgreSQL connection test failed:", error);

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
