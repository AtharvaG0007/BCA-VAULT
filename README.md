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

## Development and release

Use Node 22 and npm. See [the academic release guide](docs/ACADEMIC_RELEASE.md) for the schema audit, required migration reconciliation, storage, configuration, Vercel release and rollback.

```sh
npm ci
npm run dev
```

```sh
npm run lint
npm run typecheck
npm run typecheck:edge
npm test
npm run build
npm run test:browser
```

Student workspace at `/app/dashboard`. Academic administration at `/admin/academic`. The database verifies Arcade submissions using `submit_game`. The current release includes ten activities with three levels each.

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
