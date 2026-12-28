
import { NextResponse } from "next/server";
import { getPostgresPool } from "@/lib/database/postgres-connection";

export async function POST(request: Request) {
  // This endpoint is only for local development.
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

    const target = body.target;
    const pool = getPostgresPool(target);

    const databaseResult = await pool.query(
      "SELECT current_database() AS database_name, current_user AS role_name"
    );

    const tablesResult = await pool.query(`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public'
        AND table_type = 'BASE TABLE'
      ORDER BY table_name
    `);

    return NextResponse.json({
      success: true,
      target,
      database: databaseResult.rows[0].database_name,
      role: databaseResult.rows[0].role_name,
      tables: tablesResult.rows.map((row) => row.table_name),
    });
  } catch (error) {
    console.error("Database connection check failed:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Could not connect to the selected database.",
      },
      { status: 500 }
    );
  }
}
