# Academic workspace release

## Before a production release

The target branch is `feat/free-ai-learning-arcade`. Keep the current production revision available for rollback. A local PostgreSQL fixture cannot establish parity with the linked project. No production migration has been inferred from a filename.

1. Confirm project ownership and run `scripts/release_audit.sql` in the intended Supabase SQL editor. Keep the output private. Export a database backup and a separate inventory and backup of Storage objects. Record the existing Vercel deployment and Edge versions.
2. With the authenticated Supabase CLI, run `supabase link --project-ref <ref>`, `supabase migration list --linked` and `supabase functions list --project-ref <ref>`. Compare versions, names, migration SQL, columns, constraints, role grants and storage policies with the audit. Check the deployed function names, particularly the historical KV server.
3. **Stop on migration drift.** Two historical files share version `20260906000600`. Determine which SQL was applied by inspecting the migration statements and installed functions. Preserve the recorded version. Assign a unique version to any unapplied change after review. Never mark an unapplied migration complete, reset the database, or replay the historical payment or scheduler migrations blindly. The initial schema assumes existing Supabase Auth, Storage and a protected `admin_profiles` table with an own-row SELECT policy.
4. The repository foundation version is `20261221145525`, followed by index `20261221145610`. The wrapper SQL delimiter has been corrected for replay. For a project already at these versions, verify all five tables and the service-role-only rate limiter. Do not recreate them. Compare the installed quiz API with version `20261009120000` before replacing it. Review any differences first.
5. Apply the seven `20261222` versions in ascending order in a disposable copy first. Run `supabase db push --linked --dry-run` and inspect every pending change before `supabase db push --linked`. Re-run the audit and compare financial counts and audit history. Validate access with separate student, second student, suspended and administrator identities. Validate the native email confirmation flow and password recovery. Configure Supabase Auth site and redirect URLs for the canonical Vercel origin including `/dashboard` and `/auth/update-password`.

## Data and permissions

The catalog imports existing Semester 1 units and topics and Semester 2 subject titles. Remaining structure needs administrator verification. Do not infer syllabus coverage from game subjects. Original practice is labelled separately from paper questions. The subject catalog is keyed by the existing globally unique course code.

Use `/admin/academic` as an active superadmin. Choose a semester, then a subject, unit and topic. Save drafts before publishing. Units can be reordered. Upload PDFs up to 25 MB to the private `bca-notes` bucket. The UI checks the PDF header and Storage enforces MIME and size. Uploads require a trusted administrator. Review orphaned uploads if the metadata write fails. Existing `Bca_notes` and `most-repeated-questions` must stay private. Signed links last 180 seconds. Reopen a document to renew access. Check stale watermarked copies if an existing document is replaced.

Review historical unclassified notes and attach their correct topics. The archive imports only published PDFs from recognized academic buckets. Existing matching storage paths remain unchanged. Investigate conflicts and missing objects before release. Check for historical notices in `admin_notices` and reconcile academic entries against `notices` without duplicating notices or publishing financial updates.

To populate Insights, upload a paper with its actual year and source, verify and publish it, then link classified questions. Count each distinct verified paper once per topic and question format. The denominator is all published verified papers for that subject. Counts across formats are not additive. Unverified or unavailable source data must produce no frequency claim.

Study records are owner-scoped. Practice self-assessment is personal feedback. Competition results and Arcade scores are computed in PostgreSQL. The Arcade RPC accepts only game, level and answer. Each user has 15 submissions per minute. The tutor uses published titles and descriptions, not full-text PDF extraction. Provider replies are cached for six hours per student and context. No provider is required for the offline guides. Review usage and fallback events under Monitoring.

## Deployment

Use Node 22 and the existing Vercel project with `npm ci`, `npm run build` and output `dist`. Set the two Vite variables together. They are public. The original public project defaults remain for compatibility. Vercel server functions use `SUPABASE_URL`, `SUPABASE_SECRET_KEY` and `APP_URL`. Never give Vite the server key. Use separate deployment environments for staging and production. See `.env.example` for optional provider keys, exact CORS origins and existing mailer settings. Supabase injects its URL and service role into hosted functions. Keep secrets out of shell history and source control. The CLI and CI use `SUPABASE_ACCESS_TOKEN`, `SUPABASE_PROJECT_REF` and `SUPABASE_DB_PASSWORD` outside the frontend.

Deploy changed functions against the verified linked project after schema checks. Keep JWT verification for authenticated endpoints. Historical account endpoints now return 410. The public FAQ is deterministic.

```sh
for fn in bca-admin student-note-signed-url generate-signed-url student-learning-chat gemini-chat exam-kits payment-evidence student-account-create student-account-claim
do
  supabase functions deploy "$fn"
done
supabase functions deploy public-support-chat --no-verify-jwt
```

For the legacy server, deploy the updated server source only under the confirmed existing slug. Do not create a parallel server. Review external callers before decommissioning legacy functions. Do not deploy without credentials. Use a Vercel preview against staging before promotion. Check CORS, deep links, PDF viewing on mobile, admin uploads, auth emails, provider timeouts and database isolation with real staging sessions.

## Verification and rollback

Run `npm ci`, `npm run lint`, `npm run typecheck`, `npm run typecheck:edge`, `npm test`, `npm run build` and `npm run test:browser`. The browser suite uses intercepted fixtures and a local Chromium executable. Database tests use isolated PGlite fixtures and selected migrations. They do not apply the complete legacy chain. Use actual iOS Safari and Android Chrome for release verification.

On regression, pause promotion, roll Vercel back to the last compatible free release, and restore matching function versions. Keep retired submission endpoints closed. Avoid reverting to an active checkout. Preserve the additive tables and new student records. Correct schema drift through reviewed forward migrations. Restore a backup into a separate recovery project first if needed. Never overwrite production to roll back a UI issue.

For 403 responses check the active profile, authenticated role, publication state and exact origin. For a missing table or RPC check the migration list and refresh the PostgREST schema cache after successful migration. For missing PDF files check the bucket and exact object path. For 429 responses wait for the request window and inspect provider quotas. Never expose credentials or bypass RLS for troubleshooting.
