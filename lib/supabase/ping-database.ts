import { createAdminClient } from "@/lib/supabase/admin";

export async function pingSupabaseDatabase() {
  const supabase = createAdminClient();
  const { count, error } = await supabase.from("sites").select("id", { count: "exact", head: true });

  if (error) {
    throw new Error(error.message);
  }

  return {
    checkedAt: new Date().toISOString(),
    sitesCount: count ?? 0
  };
}