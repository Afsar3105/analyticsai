
import { NextResponse } from "next/server";

import { validateSqlQuery } from "@/lib/database/sql-validator";

export async function POST(request: Request) {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json(
      { success: false, message: "Not found" },
      { status: 404 }
    );
  }

  try {
    const body = await request.json().catch(() => null);

    if (!body || typeof body.sql !== "string") {
      return NextResponse.json(
        { success: false, message: "A SQL query is required." },
        { status: 400 }
      );
    }

    const result = validateSqlQuery(body.sql);

    return NextResponse.json({
      success: true,
      validation: result,
    });
  } catch {
    return NextResponse.json(
      { success: false, message: "Validation request failed." },
      { status: 400 }
    );
  }
}
