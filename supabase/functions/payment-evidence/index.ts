import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const ALLOWED_ORIGINS = new Set([
  "https://bca-vault.portalbcavault.workers.dev",
  "https://bcavault.in",
  "https://www.bcavault.in",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:3000",
  "http://localhost:4173",
]);

function isAllowedOrigin(origin: string): boolean {
  if (!origin) return false;
  if (ALLOWED_ORIGINS.has(origin)) return true;
  if (/^https:\/\/bca-vault(-[a-z0-9]+)?\.portalbcavault\.workers\.dev$/.test(origin)) return true;
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return true;
  return false;
}

function getCorsHeaders(req: Request) {
  const origin = req.headers.get("Origin") || "";
  const isAllowed = isAllowedOrigin(origin);
  const allowOrigin = isAllowed ? origin : "https://bca-vault.portalbcavault.workers.dev";

  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type, x-requested-with",
    "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
}

const url = Deno.env.get("SUPABASE_URL") ?? "";
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });

const bucket = "bca-payment-evidence";
function respond(body: unknown, status = 200, corsHeaders: Record<string, string>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
    },
  });
}

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

async function getOptionalUser(request: Request) {
  const token = request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) {
    return { user: null };
  }
  const { data: { user }, error } = await admin.auth.getUser(token);
  if (error || !user) {
    return { user: null };
  }
  return { user };
}

Deno.serve(async (request: Request) => {
  const corsHeaders = getCorsHeaders(request);

  // 1. Handle OPTIONS preflight immediately
  if (request.method === "OPTIONS") {
    return new Response("ok", {
      status: 200,
      headers: corsHeaders,
    });
  }

  if (request.method !== "POST") {
    return respond({ success: false, error: "Method not allowed." }, 405, corsHeaders);
  }

  // 2. Identify caller (can be guest or logged-in student)
  const { user } = await getOptionalUser(request);

  try {
    const body = (await request.json().catch(() => ({}))) as Record<string, any>;
    const action = text(body.action);


    // Admin-only register and review. The service-role key stays in this Edge Function.
    if (action === "admin-list" || action === "admin-review") {
      if (!user) return respond({ success: false, error: "Super Admin sign-in required." }, 401, corsHeaders);
      const { data: adminProfile } = await admin.from("admin_profiles").select("user_id")
        .eq("user_id", user.id).eq("role", "superadmin").eq("status", "active").maybeSingle();
      if (!adminProfile) return respond({ success: false, error: "Super Admin access required." }, 403, corsHeaders);
      if (action === "admin-list") {
        const [{ data: students, error: studentError }, { data: submissions, error: submissionError }] = await Promise.all([
          admin.from("profiles").select("user_id,full_name,email,phone,course,semester,status,created_at").order("created_at", { ascending: false }).limit(2000),
          admin.from("payment_submissions").select("id,reference_id,user_id,full_name,email,phone,course,semester,amount,utr,screenshot_bucket,screenshot_path,status,admin_notes,verified_at,created_at,bundle_id").order("created_at", { ascending: false }).limit(2000),
        ]);
        if (studentError) throw studentError;
        if (submissionError) throw submissionError;
        const evidence = await Promise.all((submissions ?? []).map(async (row: any) => {
          if(row.screenshot_bucket!==bucket)return {...row,screenshot_url:null};
          const { data } = await admin.storage.from(bucket).createSignedUrl(row.screenshot_path, 300);
          return { ...row, screenshot_url: data?.signedUrl ?? null };
        }));
        return respond({ success: true, students: students ?? [], submissions: evidence }, 200, corsHeaders);
      }
      const submissionId = text(body.submission_id);
      const decision = text(body.decision);
      const adminNotes = text(body.admin_notes);
      if (!submissionId || !["approved", "rejected"].includes(decision)) return respond({ success: false, error: "Invalid review request." }, 400, corsHeaders);
      if (decision === "rejected" && adminNotes.length < 3) return respond({ success: false, error: "A rejection reason is required." }, 400, corsHeaders);
      const { data: submission } = await admin.from("payment_submissions").select("id,user_id,bundle_id,status").eq("id", submissionId).maybeSingle();
      if (!submission) return respond({ success: false, error: "Payment submission not found." }, 404, corsHeaders);
      if (submission.status !== "pending") return respond({ success: false, error: "This payment has already been reviewed." }, 409, corsHeaders);
      const { data: updated, error: updateError } = await admin.from("payment_submissions").update({
        status: decision, admin_notes: adminNotes || null, verified_at: new Date().toISOString(), verified_by: user.id,
      }).eq("id", submissionId).eq("status", "pending").select("id").maybeSingle();
      if (updateError) throw updateError;
      if (!updated) return respond({ success: false, error: "Another admin already reviewed this payment. Refresh the register." }, 409, corsHeaders);
      if (decision === "approved" && submission.user_id && submission.bundle_id) {
        const { error: accessError } = await admin.from("access_permissions").upsert({
          user_id: submission.user_id, bundle_id: submission.bundle_id, status: "active",
          granted_at: new Date().toISOString(), granted_by: user.id, expires_at: null,
        }, { onConflict: "user_id,bundle_id" });
        if (accessError) throw accessError;
      }
      return respond({ success: true, status: decision }, 200, corsHeaders);
    }

    return respond({success:false,error:"Student submissions have been retired."},410,corsHeaders);
  } catch (error: any) {
    console.error("Payment Edge Function Error:", error);
    return respond({ success: false, error: error.message || "Unable to process payment evidence." }, 500, corsHeaders);
  }
});
