import "jsr:@supabase/functions-js/edge-runtime.d.ts";
// Historical claims no longer create auto-confirmed accounts.
Deno.serve(() =>
  Response.json(
    { error: "Use student registration or reset your password." },
    { status: 410 },
  ),
);
