
import { NextResponse } from "next/server";

import { createSupabaseServerClient } from "@/lib/supabase/supabase-server";

interface RouteContext {
  params: Promise<{
    reportId: string;
  }>;
}

export async function GET(
  _request: Request,
  { params }: RouteContext
) {
  try {
    const { reportId } = await params;

    if (!reportId) {
      return NextResponse.json(
        { error: "Report ID is required." },
        { status: 400 }
      );
    }

    const supabase = await createSupabaseServerClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Please sign in to view this report." },
        { status: 401 }
      );
    }

    const { data: report, error } = await supabase
      .from("saved_reports")
      .select(
        `
          id,
          title,
          question,
          sql_query,
          database_connection_id,
          database_name,
          database_type,
          result_rows,
          row_count,
          truncated,
          explanation,
          selected_tool,
          created_at,
          updated_at
        `
      )
      .eq("id", reportId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (error) {
      console.error("Fetch report details error:", error);

      return NextResponse.json(
        { error: "Unable to retrieve this report." },
        { status: 500 }
      );
    }

    if (!report) {
      return NextResponse.json(
        { error: "Report not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      report,
    });
  } catch (error) {
    console.error("Report details API error:", error);

    return NextResponse.json(
      { error: "An unexpected error occurred." },
      { status: 500 }
    );
  }
}
