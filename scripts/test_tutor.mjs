import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import assert from "node:assert/strict";
let handler,
  allow = true,
  cache,
  requests = 0;
const env = {};
const ctx = {
  Deno: { env: { get: (key) => env[key] }, serve: (fn) => (handler = fn) },
  Request,
  Response,
  crypto,
  TextEncoder,
  AbortSignal,
  URL,
  setTimeout,
  console: { warn() {}, error() {} },
  fetch: async (url, opts) => {
    requests++;
    if (url.includes("googleapis")) return new Response("", { status: 503 });
    assert.match(JSON.parse(opts.body).messages[0].content, /Example lecture/);
    return Response.json({
      choices: [{ message: { content: "Worked example" } }],
    });
  },
};
function load(file, imports) {
  const exports = {};
  vm.runInNewContext(
    ts.transpileModule(fs.readFileSync("supabase/functions/" + file, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    }).outputText,
    { ...ctx, exports, require: imports },
  );
  return exports;
}
const router = load("_shared/ai-provider-router.ts");
const admin = {
  auth: { getUser: async () => ({ data: { user } }) },
  rpc: async () => ({ data: allow }),
  from(table) {
    const query = {
      select: () => query,
      eq: () => query,
      gt: () => query,
      limit: async () => ({ data: [{ title: "Example lecture" }] }),
      maybeSingle: async () => ({
        data: table === "profiles" ? { semester: 1, status: "active" } : cache,
      }),
      insert: async () => ({}),
      upsert: async (row) => {
        cache = row;
        return {};
      },
    };
    return query;
  },
};
const user = { id: "student" };
load("student-learning-chat/index.ts", (name) =>
  name.includes("provider-router") ? router : { createClient: () => admin },
);
const ask = (message, token = "Bearer fixture") =>
  handler(
    new Request("https://example.org/chat", {
      method: "POST",
      headers: { Authorization: token },
      body: JSON.stringify({ message }),
    }),
  );
assert.equal((await ask("pointers", "")).status, 401);
assert.equal((await ask("a".repeat(1501))).status, 400);
assert.equal((await ask({})).status, 400);
assert.equal(
  (
    await handler(
      new Request("https://example.org/chat", {
        method: "POST",
        headers: { Authorization: "Bearer fixture" },
        body: JSON.stringify({ message: "practice", topicId: "missing-unit" }),
      }),
    )
  ).status,
  400,
);
allow = false;
assert.equal((await ask("pointers")).status, 429);
allow = true;
const offline = await (await ask("pointers")).json();
assert.equal(offline.aiUnavailable, true);
assert.match(offline.reply, /memory address/);
assert.match(offline.reply, /Example lecture/);
assert.equal(requests, 0);
env.GEMINI_API_KEY = "fixture";
env.GROQ_API_KEY = "fixture";
assert.equal((await (await ask("explain")).json()).provider, "groq");
assert.equal(requests, 3);
assert.equal((await (await ask("explain")).json()).cached, true);
assert.equal(requests, 3);
console.log(
  "PASS tutor authentication, validation, limits, offline guide, grounding, retry, fallback and cache",
);
