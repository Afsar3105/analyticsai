
import { NextResponse, connection } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/supabase-server";


export async function GET() {
    await connection();
    try {
      
  
      const supabase = await createSupabaseServerClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Please sign in to view your reports." },
        { status: 401 }
      );
    }

    const { data: reports, error } = await supabase
      .from("saved_reports")
      .select(
        `
          id,
          title,
          question,
          database_name,
          database_type,
          row_count,
          truncated,
          selected_tool,
          created_at,
          updated_at
        `
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(100);

    if (error) {
      console.error("Fetch reports error:", error);

      return NextResponse.json(
        { error: "Unable to retrieve your reports." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      reports: reports ?? [],
    });
  } catch (error) {
    console.error("Reports list API error:", error);

    return NextResponse.json(
      { error: "An unexpected error occurred." },
      { status: 500 }
    );
  }
}
