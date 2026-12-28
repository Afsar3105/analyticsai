import { NextResponse } from "next/server";
import { isIP } from "node:net";
import { Pool, type PoolConfig } from "pg";

import { createSupabaseServerClient } from "@/lib/supabase/supabase-server";
import { createSupabaseAdminClient } from "@/lib/supabase/supabase-admin";
import {
  encryptConnectionString,
  ENCRYPTION_KEY_VERSION,
} from "@/lib/security/connection-encryption";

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
    const [a, b] = normalized.split(".").map(Number);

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

function buildConnectionConfig(
  body: SaveConnectionInput
): PoolConfig {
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

    if (isUnsafeHost(parsedUrl.hostname)) {
      throw new Error("This database host is not allowed.");
    }

    return {
      connectionString: body.connectionString.trim(),
      max: 1,
      connectionTimeoutMillis: 10_000,
      idleTimeoutMillis: 1_000,
      ssl:
        parsedUrl.searchParams.get("sslmode") === "disable"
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
    ssl:
      body.ssl === false
        ? false
        : { rejectUnauthorized: true },
    max: 1,
    connectionTimeoutMillis: 10_000,
    idleTimeoutMillis: 1_000,
  };
}

export async function POST(request: Request) {
  // Keep this feature development-only until production
  // authentication, rate limiting, and network protections are ready.
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json(
      { success: false, message: "Not found" },
      { status: 404 }
    );
  }

  let pool: Pool | undefined;

  try {
    // Verify the current user.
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
        { success: false, message: "Invalid connection mode." },
        { status: 400 }
      );
    }

    // Validate and test the connection before saving it.
    const config = buildConnectionConfig(body);
    pool = new Pool(config);

    const result = await pool.query<{
      database_name: string;
      role_name: string;
    }>(
      `SELECT current_database() AS database_name,
              current_user AS role_name`
    );

    const databaseName = result.rows[0].database_name;

    // Store the complete configuration encrypted.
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

    // Derive safe display metadata.
    let host: string | null = null;
    let port: number | null = null;

    if (body.mode === "fields") {
      host = body.host?.trim() ?? null;
      port = Number(body.port ?? 5432);
    } else {
      const parsedUrl = new URL(body.connectionString!.trim());
      host = parsedUrl.hostname;
      port = Number(parsedUrl.port || 5432);
    }

    // Save through the server-only admin client.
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
        ssl_enabled:
          body.mode === "fields"
            ? body.ssl !== false
            : new URL(body.connectionString!.trim())
                .searchParams.get("sslmode") !== "disable",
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
      "Please fill in all required connection fields.",
      "Enter a valid port between 1 and 65535.",
    ];

    const isValidationError = safeErrors.includes(message);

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