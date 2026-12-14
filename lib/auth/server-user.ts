import { createClient } from "@/lib/supabase/server";

function resolveUserName(metadata: Record<string, unknown>, email: string) {
  if (typeof metadata.full_name === "string" && metadata.full_name.trim()) {
    return metadata.full_name.trim();
  }

  const localPart = email.split("@")[0]?.trim();
  return localPart || email;
}

export async function getServerUserName() {
  const supabase = await createClient();
  const {
    data: { user },
    error
  } = await supabase.auth.getUser();

  if (error || !user) {
    return null;
  }

  return resolveUserName((user.user_metadata ?? {}) as Record<string, unknown>, user.email ?? "");
}