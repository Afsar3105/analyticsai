
import { NextResponse } from "next/server";

import { createSupabaseServerClient } from "@/lib/supabase/supabase-server";

import { createSupabaseAdminClient } from "@/lib/supabase/supabase-admin";

interface SaveReportBody {
  title: string;
  question: string;
  sql: string;
  result: {
    rows: Record<string, unknown>[];
    rowCount: number;
    truncated: boolean;
  };
  explanation?: string | null;
  selectedTool?: string | null;
  databaseConnectionId?: string | null;
  databaseName?: string;
  databaseType?: string;
}

export async function POST(request: Request) {
  try {
    const supabase = await createSupabaseServerClient();

    // Confirm that the user is signed in.
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Please sign in to save reports." },
        { status: 401 }
      );
    }

    const body = (await request.json()) as SaveReportBody;

    // Validate required fields.
    if (
      typeof body.title !== "string" ||
      !body.title.trim() ||
      typeof body.question !== "string" ||
      !body.question.trim() ||
      typeof body.sql !== "string" ||
      !body.sql.trim() ||
      !body.result ||
      !Array.isArray(body.result.rows)
    ) {
      return NextResponse.json(
        { error: "Invalid report data." },
        { status: 400 }
      );
    }

    if (
      body.title.length > 120 ||
      body.question.length > 5000 ||
      body.sql.length > 20000 ||
      body.result.rows.length > 100
    ) {
      return NextResponse.json(
        { error: "Report data exceeds the allowed limits." },
        { status: 400 }
      );
    }

    const connectionId = body.databaseConnectionId || null;

    let databaseName = body.databaseName || "AnalyticsAI Demo Database";
    let databaseType = "postgres";

    // If this report uses a saved connection, verify ownership.
    // If this report uses a saved connection, verify ownership.
if (connectionId) {
    const admin = createSupabaseAdminClient();
  
    const { data: connection, error: connectionError } = await admin
      .from("data_sources")
      .select("id, name, database_name, database_type")
      .eq("id", connectionId)
      .eq("user_id", user.id)
      .maybeSingle();
  
    if (connectionError) {
      console.error("Report connection lookup failed:", connectionError);
    }
  
    if (connectionError || !connection) {
      return NextResponse.json(
        { error: "The selected database connection was not found." },
        { status: 404 }
      );
    }
  
    databaseName = connection.database_name || connection.name;
    databaseType = connection.database_type || "postgres";
  }

    // Save the analysis snapshot in Supabase.
    const { data: report, error: saveError } = await supabase
      .from("saved_reports")
      .insert({
        user_id: user.id,
        title: body.title.trim(),
        question: body.question.trim(),
        sql_query: body.sql.trim(),
        database_connection_id: connectionId,
        database_name: databaseName,
        database_type: databaseType,
        result_rows: body.result.rows,
        row_count: body.result.rowCount,
        truncated: body.result.truncated,
        explanation: body.explanation || null,
        selected_tool: body.selectedTool || null,
      })
      .select("id, title, created_at")
      .single();

    if (saveError) {
      console.error("Save report error:", saveError);

      return NextResponse.json(
        { error: "Unable to save this report." },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        report,
        message: "Report saved successfully.",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Save report API error:", error);

    return NextResponse.json(
      { error: "An unexpected error occurred while saving the report." },
      { status: 500 }
    );
  }
}
