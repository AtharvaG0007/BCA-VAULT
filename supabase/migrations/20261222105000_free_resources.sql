begin;
-- Only already-published academic PDFs. No order, payment or evidence rows move.
do $$
begin
 if to_regclass('public.exam_kit_content') is not null then
 insert into public.notes(title,description,resource_type,storage_bucket,storage_path,semester,subject_id,subject,published,status,source)
 select distinct on(k.storage_path) coalesce(s.title,'Semester 1')||' · Revision material',
 'Practice material for independent revision.','revision',k.storage_bucket,k.storage_path,1,s.id,s.title,true,'published','BCA Vault archive'
 from public.exam_kit_content k left join public.subjects s on s.semester=1 and s.code=case k.subject_id when 'foundation' then '103' when 'algorithms' then '101' when 'client-side' then '105' end
 where k.published and k.storage_bucket in ('Bca_notes','bca-notes','most-repeated-questions') and lower(k.storage_path) like '%.pdf'
 and k.storage_path not like '.watermarked/%'
 order by k.storage_path,k.id on conflict(storage_path) do nothing;
 end if;
end $$;
-- User-facing metadata for historical resources, without changing the originals.
create view public.library_catalog with(security_invoker=true) as
select id,semester,subject,subject_id,unit_id,topic_id,resource_type,file_bytes,source,verified,paper_year,created_at,
 case when title ~* '(most[ _-]*)?repeated|referral|₹|premium|exam kit' then coalesce(subject,'BCA')||' · Revision material' else title end title,
 case when description ~* '(most[ _-]*)?repeated|referral|₹|premium|exam kit|payment|purchase' then 'Practice material for independent revision.' else description end description
from public.notes where published and status='published';
grant select on public.library_catalog to authenticated;
create view public.student_reading with(security_invoker=true) as
select n.*,l.bookmarked,l.viewed_at from public.library_catalog n left join public.study_library l on l.note_id=n.id and l.user_id=auth.uid();
grant select on public.student_reading to authenticated;
create or replace view public.academic_index with(security_invoker=true) as
select s.id,'subject' kind,s.title,s.semester,s.id subject_id,null::uuid unit_id,null::uuid topic_id,s.code detail from public.subjects s
union all select u.id,'unit',u.title,s.semester,s.id,u.id,null,u.description from public.units u join public.subjects s on u.subject_id=s.id
union all select t.id,'topic',t.title,s.semester,s.id,t.unit_id,t.id,t.description from public.topics t join public.subjects s on t.subject_id=s.id join public.units u on u.id=t.unit_id
union all select n.id,case when n.resource_type='practical' then 'practical PDF' else n.resource_type end,n.title,n.semester,n.subject_id,n.unit_id,n.topic_id,n.description from public.library_catalog n
union all select q.id,q.kind,q.prompt,s.semester,s.id,t.unit_id,t.id,q.source from public.study_questions q join public.topics t on t.id=q.topic_id join public.subjects s on s.id=t.subject_id
union all select c.id,'card',c.front,s.semester,s.id,t.unit_id,t.id,c.back from public.study_cards c join public.topics t on t.id=c.topic_id join public.subjects s on s.id=t.subject_id;

-- Prevent client-side submissions. Administrators retain management and audit access.
create policy historical_payments_only on public.payment_submissions as restrictive for insert to authenticated,anon with check(public.is_active_admin());
create policy historical_payments_update on public.payment_submissions as restrictive for update to authenticated,anon using(public.is_active_admin()) with check(public.is_active_admin());
grant select,insert,update,delete on public.notices to authenticated;
create policy academic_notices_only on public.notices as restrictive for select to authenticated using(public.is_active_admin() or notice_type<>'payment');
create function public.report_learning_error(area text) returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or area not in ('student','admin','public') then return; end if;
 if not exists(select from public.activity_logs where actor_id=auth.uid() and action='application_error' and created_at>now()-interval '5 minutes') then
 insert into public.activity_logs(actor_id,action,target_type) values(auth.uid(),'application_error',area);
 end if;
end $$;
revoke all on function public.report_learning_error from public,anon;
grant execute on function public.report_learning_error to authenticated;
commit;
