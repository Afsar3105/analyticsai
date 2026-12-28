
import { NextResponse } from "next/server";

import { getPostgresPool } from "@/lib/database/postgres-connection";
import { inspectPostgresSchema } from "@/lib/database/postgres-schema-inspector";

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
      (body.target !== "demo" && body.target !== "test")
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid database target." },
        { status: 400 }
      );
    }

    const pool = getPostgresPool(body.target);

    const schema = await inspectPostgresSchema(pool);

    return NextResponse.json({
      success: true,
      target: body.target,
      schema,
    });
  } catch (error) {
    console.error("Schema inspection failed:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to inspect the database schema.",
      },
      { status: 500 }
    );
  }
}
