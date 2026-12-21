import "jsr:@supabase/functions-js/edge-runtime.d.ts";
// Retire the legacy auto-confirming endpoint. Sign-ups use Supabase Auth directly.
Deno.serve(() =>
  Response.json(
    { error: "Please register through the student sign-up page." },
    { status: 410 },
  ),
);
