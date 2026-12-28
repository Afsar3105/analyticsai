
import { NextResponse } from "next/server";

import { getPostgresPool } from "@/lib/database/postgres-connection";
import { executePostgresQuery } from "@/lib/database/postgres-query-executor";

export async function POST(request: Request) {
  // Development-only endpoint.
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
      typeof body.sql !== "string"
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "A valid database target and SQL query are required.",
        },
        { status: 400 }
      );
    }

    const pool = getPostgresPool(body.target);

    const result = await executePostgresQuery(pool, body.sql);

    return NextResponse.json({
      success: true,
      target: body.target,
      result,
    });
  } catch (error) {
    console.error("Query API failed:", error);

    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "Query execution failed.",
      },
      { status: 400 }
    );
  }
}
