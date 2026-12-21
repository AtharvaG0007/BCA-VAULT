-- Run as project owner, never through the browser. No customer data or keys.
begin transaction read only;
select version,name from supabase_migrations.schema_migrations order by version;
select n.nspname,c.relname,c.relrowsecurity
from pg_class c join pg_namespace n on n.oid=c.relnamespace
where n.nspname in ('public','private','storage','quiz_private') and c.relkind in ('r','p') order by 1,2;
select schemaname,tablename,policyname,roles,cmd,permissive,qual,with_check
from pg_policies where schemaname in ('public','storage','private','quiz_private') order by 1,2,3;
select routine_schema,routine_name,grantee,privilege_type from information_schema.routine_privileges
where routine_schema in ('public','private','quiz_private') and grantee in ('anon','authenticated','PUBLIC') order by 1,2;
select id,public,allowed_mime_types,file_size_limit from storage.buckets order by id;
select v.name,to_regclass('public.'||v.name) is not null present
from (values ('ai_response_cache'),('ai_request_windows'),('learning_games'),('student_game_progress'),('game_attempts'),('notices'),('admin_notices'),('admin_profiles')) v(name);
select count(*) historical_payments from public.payment_submissions;
select count(*) historical_orders from public.exam_kit_orders;
select count(*) audit_rows from public.activity_logs;
select semester,count(*) published,count(*) filter(where topic_id is null) unclassified
from public.notes where published group by semester;
select storage_bucket,count(*) published_missing_files from public.notes n where n.published and not exists
(select from storage.objects o where o.bucket_id=n.storage_bucket and o.name=n.storage_path) group by storage_bucket;
rollback;
