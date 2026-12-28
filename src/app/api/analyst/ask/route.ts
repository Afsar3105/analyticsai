
import { NextResponse } from "next/server";
import ipaddr from "ipaddr.js";

import {
  getPostgresPool,
  type DatabaseTarget,
} from "@/lib/database/postgres-connection";

import {
  getDatabaseSchema,
  getDatabaseSchemaFromPool,
} from "@/lib/ai/schema-context";

import { generateSqlQuery } from "@/lib/ai/sql-generator";
import { generateAnalysisInsight } from "@/lib/ai/insight-generator";

import { validateSqlQuery } from "@/lib/database/sql-validator";
import { executePostgresQuery } from "@/lib/database/postgres-query-executor";

import { getSavedPostgresPool } from "@/lib/database/saved-postgres-connection";
import { createSupabaseServerClient } from "@/lib/supabase/supabase-server";

import { checkAnalystRateLimit } from "@/lib/security/rate-limiter";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
};

/**
 * Gets a guest identifier from the deployment environment.
 *
 * Local development uses a fixed loopback identifier.
 * Production requires a valid IP supplied by Vercel.
 */
function getGuestIdentifier(request: Request): string {
  if (process.env.NODE_ENV === "development") {
    return "127.0.0.1";
  }

  if (process.env.VERCEL !== "1") {
    throw new Error("Trusted client IP information is unavailable.");
  }

  const realIp = request.headers.get("x-real-ip")?.trim();

  const forwardedFor = request.headers
    .get("x-forwarded-for")
    ?.split(",")[0]
    .trim();

  const clientIp = realIp || forwardedFor;

  if (!clientIp || !ipaddr.isValid(clientIp)) {
    throw new Error("A valid client IP could not be determined.");
  }

  return ipaddr.parse(clientIp).toString();
}

export async function POST(request: Request) {
  try {
    // 1. Validate the incoming request.
    const body = await request.json().catch(() => null);

    if (
      !body ||
      typeof body.question !== "string" ||
      !body.question.trim()
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "A valid database selection and question are required.",
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const question = body.question.trim();

    if (question.length > 2000) {
      return NextResponse.json(
        {
          success: false,
          message: "Your question is too long. Maximum 2,000 characters.",
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    // 2. Validate the selected database.
    const hasTarget =
      body.target === "demo" || body.target === "test";

    const hasConnectionId =
      typeof body.connectionId === "string" &&
      UUID_PATTERN.test(body.connectionId);

    if (
      (hasTarget && hasConnectionId) ||
      (!hasTarget && !hasConnectionId) ||
      (body.target !== undefined && !hasTarget) ||
      (body.connectionId !== undefined && !hasConnectionId)
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "A valid database selection is required.",
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    // 3. Identify the signed-in user, if available.
    const supabase = await createSupabaseServerClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    // Saved connections always require authentication.
    if (hasConnectionId && (authError || !user)) {
      return NextResponse.json(
        {
          success: false,
          message: "Please sign in to analyse a saved database.",
        },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }

    // 4. Apply rate limiting before database and Gemini operations.
    let rateLimit;

    try {
      if (user) {
        rateLimit = await checkAnalystRateLimit(user.id, "user");
      } else {
        const guestIdentifier = getGuestIdentifier(request);

        rateLimit = await checkAnalystRateLimit(
          guestIdentifier,
          "guest"
        );
      }
    } catch {
      console.error("AnalyticsAI rate limiting is unavailable.");

      return NextResponse.json(
        {
          success: false,
          message: "The analysis service is temporarily unavailable. Please try again later.",
        },
        {
          status: 503,
          headers: NO_STORE_HEADERS,
        }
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
          message: "You have reached the analysis request limit. Please try again shortly.",
        },
        {
          status: 429,
          headers: {
            ...NO_STORE_HEADERS,
            "Retry-After": String(retryAfter),
          },
        }
      );
    }

    // 5. Retrieve the selected database and schema.
    let pool;
    let schema;

    let selectedTarget: DatabaseTarget | undefined;
    let selectedConnectionId: string | undefined;

    if (hasConnectionId) {
      selectedConnectionId = body.connectionId as string;
      // This function verifies ownership before decrypting credentials.
      pool = await getSavedPostgresPool(
        user!.id,
        selectedConnectionId
      );

      schema = await getDatabaseSchemaFromPool(pool);
    } else {
      selectedTarget = body.target as DatabaseTarget;

      pool = getPostgresPool(selectedTarget);
      schema = await getDatabaseSchema(selectedTarget);
    }

    // 6. Generate SQL using Gemini.
    const generation = await generateSqlQuery({
      question,
      schema,
    });

    if (!generation.success || !generation.sql) {
      return NextResponse.json(
        {
          success: false,
          stage: "generation",
          message: "Unable to generate SQL for this question. Please try rephrasing it.",
        },
        { status: 422, headers: NO_STORE_HEADERS }
      );
    }

    const sql = generation.sql;

    // 7. Validate the generated SQL.
    const validation = validateSqlQuery(sql);

    if (!validation.valid) {
      return NextResponse.json(
        {
          success: false,
          stage: "validation",
          message: "The generated SQL did not pass validation.",
        },
        { status: 422, headers: NO_STORE_HEADERS }
      );
    }

    // 8. Execute the validated SQL.
    const result = await executePostgresQuery(pool, sql);

    // 9. Generate a natural-English explanation.
    const explanation = await generateAnalysisInsight({
      question,
      sql,
      rows: result.rows,
      rowCount: result.rowCount,
    });

    // 10. Return the analysis result.
    return NextResponse.json(
      {
        success: true,
        ...(selectedTarget ? { target: selectedTarget } : {}),
        ...(selectedConnectionId
          ? { connectionId: selectedConnectionId }
          : {}),
        question,
        sql,
        explanation,
        result: {
          rows: result.rows,
          rowCount: result.rowCount,
          truncated: result.truncated,
        },
        message: "Analysis completed successfully.",
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch {
    // Do not expose raw database, authentication, or provider errors.
    console.error("AnalyticsAI analysis request failed.");

    return NextResponse.json(
      {
        success: false,
        message: "Unable to complete the analysis. Please try again.",
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
