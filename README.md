# BCA Vault

**A free BCA learning and exam-preparation workspace.**

BCA Vault brings syllabus-aligned notes, previous-year-question practice, revision workflows, quizzes and an AI learning assistant into one student workspace. The product is designed for BCA learners, beginning with the verified Bharati Vidyapeeth (Deemed to be University) BCA curriculum.

## Product principles
- Core learning resources and student learning games are free.
- Academic content is mapped to semester, subject, unit and topic.
- AI is an assistive tutor, not the source of truth for official syllabus details.
- Students should be able to keep learning when AI providers are unavailable.
- Scores and achievements are validated server-side.
- Mobile usability, accessibility and privacy are release requirements.

## Current technology
- Frontend: React 18, TypeScript, Vite, Tailwind CSS.
- Hosting: Vercel.
- Backend: Supabase Auth, PostgreSQL, Storage and Edge Functions.
- AI: server-side provider router with optional Gemini, Groq and OpenRouter adapters; response cache and deterministic educational fallback.

## Local development
Prerequisites: Node.js 20 or newer and npm.

```bash
npm ci
npm run dev
```

Quality checks:

```bash
npm run typecheck
npm run build
npm run test:quiz
npm run test:exam-kits
npm run test:notes
```

## Supabase setup
1. Link the repository to the intended Supabase project using the Supabase CLI.
2. Review the migration before applying it:
   `supabase/migrations/20261221000100_learning_foundation.sql`
3. Apply migrations using the project's normal migration workflow.
4. Deploy the updated Edge Function:
   `supabase functions deploy student-learning-chat`
5. Configure server-side function secrets. Do not put provider keys in `VITE_*` variables.

Optional provider secrets:
- `GEMINI_API_KEY`
- `GROQ_API_KEY`
- `OPENROUTER_API_KEY`
- `GEMINI_MODEL`
- `GROQ_MODEL`
- `OPENROUTER_MODEL`

Gemini is attempted first when configured, followed by Groq and OpenRouter. Only configured providers are used. Model IDs and free-tier availability change; verify them before enabling a provider. A provider free tier is not unlimited, and this repository does not promise unlimited fresh AI generations.

## Learning foundation
See [Production Learning Platform](docs/PRODUCTION_LEARNING_PLATFORM.md) for the target architecture, AI reliability model, Learning Arcade scope, rollout gates and verification checklist.

The learning foundation migration adds:
- A server-only AI response cache.
- A durable Postgres-backed per-user AI request window.
- A private rate-limit implementation exposed through a service-role-only RPC.
- RLS-protected game catalogue, student progress and game attempt tables.
- Three published Semester 1 game concepts mapped to the existing BCA syllabus.

Game score submission is intentionally not exposed to clients. A server-side game submission function must validate answers and calculate scores before progress writes are enabled.

## Important scope and accuracy notes
- The product scope is BCA, initially BVDU BCA. Do not add other degrees or universities without an explicit product decision.
- Semester 2 syllabus unit details must be verified against the official curriculum before publishing unit-level games or AI claims.
- Existing payment and entitlement records are historical data. A free-student product transition must not delete financial or audit records.
- Do not measure success only by time-on-site. Measure mastery, revision completion, exam readiness and voluntary return visits.

## Security
- Keep Supabase service-role credentials and AI provider keys server-side.
- Validate Supabase JWTs in Edge Functions.
- Keep RLS enabled on exposed tables.
- Never trust client-submitted scores, XP or achievement claims.
- Do not log full private conversations by default.
