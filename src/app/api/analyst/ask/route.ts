
import { NextResponse } from "next/server";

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

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  // Keep this endpoint development-only for now.
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json(
      { success: false, message: "Not found" },
      { status: 404 }
    );
  }

  try {
    // Step 1: Validate the incoming request.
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
        { status: 400 }
      );
    }

    const question = body.question.trim();

    if (question.length > 2000) {
      return NextResponse.json(
        {
          success: false,
          message: "Your question is too long. Maximum 2,000 characters.",
        },
        { status: 400 }
      );
    }

    // A request must select either a built-in target or a saved connection.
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
        { status: 400 }
      );
    }

    let pool;
    let schema;
    let selectedTarget: DatabaseTarget | undefined;
    let selectedConnectionId: string | undefined;

    // Step 2: Retrieve the selected database and its schema.
    if (hasConnectionId) {
      selectedConnectionId = body.connectionId;

      console.log(
        "SELECTED CONNECTION ID:",
        selectedConnectionId
      );

      // Saved connections are available only to signed-in users.
      const supabase = await createSupabaseServerClient();

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        return NextResponse.json(
          {
            success: false,
            message: "Please sign in to analyse a saved database.",
          },
          { status: 401 }
        );
      }

      // This function verifies ownership before decrypting credentials.
      if (!selectedConnectionId) {
        return NextResponse.json(
          { success: false, error: "Please select a database connection." },
          { status: 400 }
        );
      }
      
      pool = await getSavedPostgresPool(
        user.id,
        selectedConnectionId
      );

      schema = await getDatabaseSchemaFromPool(pool);
    } else {
      selectedTarget = body.target as DatabaseTarget;

      pool = getPostgresPool(selectedTarget);
      schema = await getDatabaseSchema(selectedTarget);
    }

    
    // Step 3: Debug the selected database schema.
console.log("========== ANALYTICSAI SCHEMA DEBUG ==========");
console.log("Database:", schema.databaseName);
console.log("Tables:", schema.tables.length);

for (const table of schema.tables) {
  console.log(`Table: ${table.tableName}`);

  console.log(
    "Columns:",
    table.columns.map((column) => column.name)
  );

  console.log(
    "Relationships:",
    table.relationships
  );
}

console.log("========== END SCHEMA DEBUG ==========");

// Generate SQL using Gemini.
const generation = await generateSqlQuery({
  question,
  schema,
});

    if (!generation.success || !generation.sql) {
      return NextResponse.json(
        {
          success: false,
          stage: "generation",
          message: generation.message || "SQL generation failed.",
        },
        { status: 422 }
      );
    }

    const sql = generation.sql;

    // Step 4: Validate the generated SQL.
    const validation = validateSqlQuery(sql);

    if (!validation.valid) {
      return NextResponse.json(
        {
          success: false,
          stage: "validation",
          message: "The generated SQL did not pass validation.",
        },
        { status: 422 }
      );
    }

    // Step 5: Execute the validated SQL on the selected database.
    const result = await executePostgresQuery(pool, sql);

    // Step 6: Generate a natural-English explanation.
    // Failure here will not affect the query results.
    const explanation = await generateAnalysisInsight({
      question,
      sql,
      rows: result.rows,
      rowCount: result.rowCount,
    });

    // Step 7: Return the analysis result.
    // Never return database credentials or connection strings.
    return NextResponse.json({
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
    });
  } catch (error) {
    console.error("AnalyticsAI analysis failed:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to complete the analysis. Please try again.",
      },
      { status: 500 }
    );
  }
}
