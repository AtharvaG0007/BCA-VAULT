import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { getNoteCorsHeaders } from "../_shared/note-cors.ts";
Deno.serve(async (request: Request) => {
  const headers = getNoteCorsHeaders(
    request,
    Deno.env.get("NOTE_ALLOWED_ORIGINS"),
  );
  if (request.method === "OPTIONS") return new Response("ok", { headers });
  if (request.method !== "POST")
    return Response.json({ error: "Use POST" }, { status: 405, headers });
  const body = await request.json().catch(() => null);
  if (
    typeof body?.message !== "string" ||
    !body.message.trim() ||
    body.message.length > 1000
  )
    return Response.json(
      { error: "Enter a short question." },
      { status: 400, headers },
    );
  const reply = /password|reset/i.test(body.message)
    ? "Choose Forgot password on the sign-in page. Follow the link in your email to set a new password."
    : /notes|pdf|download/i.test(body.message)
      ? "Sign in and open Library. Select a semester and subject, then choose Read PDF or Download. All published notes are free."
      : "Create a BCA student account to use the syllabus, practice, planner and tutor. For account help contact bcavault07@gmail.com.";
  return Response.json(
    { success: true, reply, source: "public_support_guide" },
    { headers },
  );
});
