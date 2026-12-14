import { NextResponse } from "next/server";
import { isCronRequestAuthorized } from "@/lib/cron-auth";
import { hasSupabaseConfig } from "@/lib/supabase/env";
import { pingSupabaseDatabase } from "@/lib/supabase/ping-database";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  if (!isCronRequestAuthorized(request)) {
    return NextResponse.json({ message: "Unauthorized." }, { status: 401 });
  }

  if (!hasSupabaseConfig() || !process.env.SUPABASE_SECRET_KEY?.trim()) {
    return NextResponse.json(
      { ok: false, message: "Supabase is not configured on this deployment." },
      { status: 500 }
    );
  }

  try {
    const result = await pingSupabaseDatabase();

    return NextResponse.json({
      ok: true,
      ...result
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        message: error instanceof Error ? error.message : "Supabase keep-alive failed."
      },
      { status: 500 }
    );
  }
}