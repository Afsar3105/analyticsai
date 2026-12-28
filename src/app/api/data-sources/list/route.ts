import { NextResponse } from "next/server";

import { createSupabaseServerClient } from "@/lib/supabase/supabase-server";
import { createSupabaseAdminClient } from "@/lib/supabase/supabase-admin";

export async function GET() {
  // Keep this API development-only for now.
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json(
      { success: false, message: "Not found" },
      { status: 404 }
    );
  }

  try {
    // Verify the currently signed-in user.
    const supabase = await createSupabaseServerClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        {
          success: false,
          message: "Please sign in to view your saved connections.",
        },
        { status: 401 }
      );
    }

    // Retrieve only connections owned by this user.
    const admin = createSupabaseAdminClient();

    const { data, error } = await admin
      .from("data_sources")
      .select(
        "id, name, database_type, host, port, database_name, status, last_tested_at, created_at"
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (error) {
      throw new Error("Could not retrieve saved connections.");
    }

    return NextResponse.json({
      success: true,
      connections: data ?? [],
    });
  } catch {
    return NextResponse.json(
      {
        success: false,
        message: "Unable to load saved connections. Please try again.",
      },
      { status: 500 }
    );
  }
}