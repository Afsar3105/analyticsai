
import { NextResponse } from "next/server";

import { createSupabaseServerClient } from "@/lib/supabase/supabase-server";
import { createSupabaseAdminClient } from "@/lib/supabase/supabase-admin";

import { closeSavedPostgresPool } from "@/lib/database/saved-postgres-connection";

export async function DELETE(request: Request) {
  // Keep this API development-only for now.
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json(
      { success: false, message: "Not found" },
      { status: 404 }
    );
  }

  try {
    const body = await request.json().catch(() => null);

    const connectionId = body?.connectionId;

    if (
      typeof connectionId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        connectionId
      )
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "A valid connection ID is required.",
        },
        { status: 400 }
      );
    }

    // Verify the signed-in user.
    const supabase = await createSupabaseServerClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        {
          success: false,
          message: "Please sign in to disconnect a database.",
        },
        { status: 401 }
      );
    }

    // Delete only the connection owned by this user.
    const admin = createSupabaseAdminClient();

    const { data, error } = await admin
      .from("data_sources")
      .delete()
      .eq("id", connectionId)
      .eq("user_id", user.id)
      .select("id")
      .maybeSingle();

    if (error) {
      throw new Error("Could not disconnect the saved database.");
    }

    if (!data) {
      return NextResponse.json(
        {
          success: false,
          message: "Saved database connection was not found.",
        },
        { status: 404 }
      );
    }

    // Close the cached pool after the saved record is deleted.
    try {
      await closeSavedPostgresPool(connectionId);
    } catch (error) {
      console.error(
        "Could not close the saved database pool:",
        error
      );
    }

    return NextResponse.json({
      success: true,
      message: "Database disconnected successfully.",
    });
  } catch (error) {
    console.error("Database disconnect failed:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to disconnect the database. Please try again.",
      },
      { status: 500 }
    );
  }
}
