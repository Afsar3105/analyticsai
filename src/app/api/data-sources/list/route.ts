
import { NextResponse } from "next/server";

import { createSupabaseServerClient } from "@/lib/supabase/supabase-server";
import { createSupabaseAdminClient } from "@/lib/supabase/supabase-admin";

const noStoreHeaders = {
  "Cache-Control": "private, no-store, max-age=0",
};

export async function GET() {
  try {
    // Step 1: Verify the currently signed-in user.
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
        {
          status: 401,
          headers: noStoreHeaders,
        }
      );
    }

    // Step 2: Retrieve only connections owned by this user.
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

    // Step 3: Return safe connection metadata only.
    return NextResponse.json(
      {
        success: true,
        connections: data ?? [],
      },
      {
        status: 200,
        headers: noStoreHeaders,
      }
    );
  } catch {
    return NextResponse.json(
      {
        success: false,
        message: "Unable to load saved connections. Please try again.",
      },
      {
        status: 500,
        headers: noStoreHeaders,
      }
    );
  }
}
