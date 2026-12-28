
import { NextResponse } from "next/server";

import { getDatabaseSchema } from "@/lib/ai/schema-context";
import { generateSqlQuery } from "@/lib/ai/sql-generator";
import { validateSqlQuery } from "@/lib/database/sql-validator";

export async function POST(request: Request) {
  // Keep this development endpoint unavailable in production for now.
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json(
      { success: false, message: "Not found" },
      { status: 404 }
    );
  }

  try {
    const body = await request.json().catch(() => null);

    if (
      !body ||
      (body.target !== "demo" && body.target !== "test") ||
      typeof body.question !== "string" ||
      !body.question.trim()
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "A valid database target and question are required.",
        },
        { status: 400 }
      );
    }

    if (body.question.length > 2000) {
      return NextResponse.json(
        {
          success: false,
          message: "Your question is too long. Maximum 2,000 characters.",
        },
        { status: 400 }
      );
    }

    // Step 1: Retrieve the selected database schema.
    const schema = await getDatabaseSchema(body.target);

    // Step 2: Ask Gemini to generate SQL.
    const generation = await generateSqlQuery({
      question: body.question,
      schema,
    });

    if (!generation.success || !generation.sql) {
      return NextResponse.json(
        {
          success: false,
          message: generation.message || "SQL generation failed.",
        },
        { status: 422 }
      );
    }

    // Step 3: Validate Gemini's generated SQL.
    const validation = validateSqlQuery(generation.sql);

    if (!validation.valid) {
      return NextResponse.json(
        {
          success: false,
          message: "Gemini generated a query that did not pass validation.",
        },
        { status: 422 }
      );
    }

    return NextResponse.json({
      success: true,
      target: body.target,
      sql: generation.sql,
      message: "SQL query generated and validated successfully.",
    });
  } catch (error) {
    console.error("SQL generation API failed:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to generate SQL. Please try again.",
      },
      { status: 500 }
    );
  }
}
