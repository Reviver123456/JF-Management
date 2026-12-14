/**
 * Minimal Supabase read to keep the project from pausing (free-tier inactivity).
 * Used by GitHub Actions and optional Render cron jobs.
 */

function readEnv(name) {
  const value = process.env[name]?.trim();
  return value || "";
}

const supabaseUrl = readEnv("NEXT_PUBLIC_SUPABASE_URL");
const secretKey = readEnv("SUPABASE_SECRET_KEY");
const publishableKey =
  readEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY") || readEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY");

if (!supabaseUrl || (!secretKey && !publishableKey)) {
  console.error(
    "Missing NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY (or publishable/anon key)."
  );
  process.exit(1);
}

const apiKey = secretKey || publishableKey;
const endpoint = `${supabaseUrl.replace(/\/$/, "")}/rest/v1/sites?select=id&limit=1`;

const response = await fetch(endpoint, {
  headers: {
    apikey: apiKey,
    Authorization: `Bearer ${apiKey}`
  }
});

const body = await response.text();

if (!response.ok) {
  console.error(`Supabase keep-alive failed (${response.status}): ${body}`);
  process.exit(1);
}

console.log(
  JSON.stringify({
    ok: true,
    checkedAt: new Date().toISOString(),
    status: response.status,
    preview: body.slice(0, 80)
  })
);