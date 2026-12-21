# BCA Vault — production learning platform

## Product contract
- Audience: BCA students only; initial curriculum is BVDU BCA.
- Student access: academic notes, practice, games and learning workflows are free.
- Learning should remain usable when every external AI provider is unavailable.
- Do not promise unlimited AI inference. Provider free tiers have quotas and can change.
- Preserve payment, audit and entitlement history. New free-access policy must be implemented as a forward-only migration.

## Current stack (retain)
- React 18 + TypeScript + Vite + Tailwind on Vercel.
- Supabase Auth, Postgres, Storage and Edge Functions.
- Existing notes, PYQ, exam kits, quizzes, notices and admin workflows remain in place during migration.

## Target architecture

```text
React / Vercel
  ├─ Academic workspace (syllabus, notes, PYQ, revision)
  ├─ Learning Arcade (deterministic games, quizzes, simulations)
  └─ AI tutor client
       |
       v
Supabase Edge Functions
  ├─ student-learning-chat (auth, validation, prompt assembly)
  ├─ provider router (Gemini -> Groq -> OpenRouter; configured providers only)
  ├─ response cache (Postgres; short TTL, no user identifiers in key)
  ├─ answer evaluator / game submission (server-authoritative)
  └─ telemetry + durable per-user request windows
       |
       v
Supabase Postgres + Storage
```

## AI reliability model
1. Authenticate the Supabase JWT and resolve the profile server-side.
2. Validate input length, history roles, message count and request size.
3. Apply a database-backed rolling request window; do not use in-memory maps in Edge Functions.
4. Normalize the prompt and check a bounded TTL cache before calling a provider.
5. Try only providers whose server-side credentials are configured. Use short timeouts and stop retrying on invalid credentials or malformed requests; fail over on rate limits, overload and transient 5xx/network errors.
6. Keep all provider keys in Supabase Edge Function secrets. Never ship them to Vite.
7. Record provider, model, latency, cache hit, outcome and token metadata without storing full private conversations by default.
8. If all providers fail, return a useful syllabus-grounded deterministic fallback and label it as fallback content.
9. AI is best-effort under a zero-cost policy. A cache hit or deterministic activity is not equivalent to fresh model inference.

Recommended secrets (all optional except the existing Gemini key):
- GEMINI_API_KEY
- GROQ_API_KEY
- OPENROUTER_API_KEY
- GEMINI_MODEL (default: gemini-2.5-flash)
- GROQ_MODEL (default: llama-3.3-70b-versatile)
- OPENROUTER_MODEL (explicitly set to a currently available free model)

Provider availability, model names and free quotas must be checked before deployment. Do not configure an unofficial proxy or share one API key in the browser.

## Learning Arcade
- Start with deterministic, syllabus-mapped experiences: C pointer memory lab, recursion trace, DBMS normalization detective, OS CPU scheduling simulator, SQL detective, HTML/CSS bug hunt.
- Add optional non-academic arcade activities only in a separate space; never award academic mastery XP for unrelated play.
- Each level must declare semester, subject code, unit/topic, prerequisites, learning objective, estimated time, difficulty and assessment rubric.
- Keep question/answer keys server-side for competitive modes. Client-side games may be deterministic, but never trust client-submitted scores.
- Store attempts and progress using the RLS-protected tables introduced in the learning foundation migration.
- XP should reward correctness, improvement and completed learning objectives—not minutes spent. Streaks should not punish missed days.

## 90-minute optional study route
- 15 min concept lesson
- 10 min game / simulation
- 15 min worked example
- 15 min PYQ practice
- 15 min AI oral explanation or answer review
- 10 min spaced-recall quiz
- 10 min reflection and next-step plan

Do not optimize for forced two-hour dwell time. Optimize for topic mastery, exam readiness, repeat voluntary use and accessible session completion.

## Rollout gates
1. Foundation: migration, global rate limit, provider router, cache and telemetry.
2. Arcade: game catalogue, 3 validated games, server-side attempt submission, student progress.
3. Learning intelligence: spaced repetition, topic mastery, adaptive practice and answer evaluation.
4. Multiplayer: only after load and abuse testing; realtime leaderboards are not a first dependency.

## Required verification
- Unit tests for provider parsing, retry policy, cache key and fallback.
- SQL tests for concurrent rate-limit calls and RLS ownership.
- Edge Function tests for 401/403/400/429, provider timeouts, malformed responses and fallback.
- Load tests at 40 simultaneous users; then 100 and 500. Report p50/p95 latency, provider failures, cache hit rate, database saturation and cost.
- Confirm current Supabase/Vercel free-plan limits before release. Zero-cost infrastructure is a constraint, not a capacity guarantee.

## Known repository debt to address
- Paid Exam Kits / legacy bundles / pricing / payment routes conflict with the free-student product promise. Do not delete payment history or financial audit data; migrate UI and access policy deliberately.
- Syllabus data has empty Semester 2 unit arrays. Do not fabricate official units; source and verify the official BVDU syllabus before publishing.
- Existing AI prompt embeds broad, mixed-university curriculum content. Narrow it to verified BVDU BCA content and retrieve only the student's semester/subject material.
- Existing in-memory AI rate limiter is not shared across Edge Function instances and must be replaced by the database RPC.
