import type { VercelRequest, VercelResponse } from "@vercel/node";

// Compatibility route. The Edge Function authenticates the bearer token and
// checks publication status before it signs a file.
export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "private, no-store");
  const token = req.headers.authorization;
  if (!token?.startsWith("Bearer "))
    return res.status(401).json({ error: "Sign in required." });
  if (typeof req.query.id !== "string")
    return res.status(400).json({ error: "Note ID required." });
  const url = process.env.SUPABASE_URL;
  if (!url)
    return res.status(503).json({ error: "Library is not configured." });
  try {
    const response = await fetch(
      url + "/functions/v1/student-note-signed-url",
      {
        method: "POST",
        headers: { Authorization: token, "Content-Type": "application/json" },
        body: JSON.stringify({ noteId: req.query.id }),
        signal: AbortSignal.timeout(25000),
      },
    );
    return res.status(response.status).json(await response.json());
  } catch {
    return res.status(503).json({ error: "Document service unavailable." });
  }
}
