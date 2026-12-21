begin;
grant select on public.library_catalog, public.study_questions, public.subjects,public.units,public.topics to service_role;
create policy active_learning on public.study_questions as restrictive for select to authenticated using(public.is_active_admin() or exists(select from public.profiles where user_id=auth.uid() and status::text='active'));
do $$ declare tab text;
begin
 foreach tab in array array['study_tasks','study_cards','study_reviews','study_results'] loop
 execute format('create policy active_learning on public.%I as restrictive for all to authenticated using(exists(select from public.profiles where user_id=auth.uid() and status::text=''active'')) with check(exists(select from public.profiles where user_id=auth.uid() and status::text=''active''))',tab);
 end loop;
end $$;

create view public.subject_progress with(security_invoker=true) as
with questions as (
 select distinct on (r.question_id) t.subject_id,r.question_id,r.correct
 from public.study_results r join public.study_questions q on r.question_id=q.id join public.topics t on t.id=q.topic_id
 where r.user_id=auth.uid() order by r.question_id,r.created_at desc,r.id
), review as (
 select t.subject_id,count(*) cards,count(*) filter(where c.due<=now()) due,count(*) filter(where c.streak>0) known
 from public.study_cards c join public.topics t on c.topic_id=t.id where c.user_id=auth.uid() group by t.subject_id
)
select s.id,s.title,s.semester,count(q.question_id) attempted,count(q.question_id) filter(where q.correct) correct,
 coalesce(r.cards,0) cards,coalesce(r.known,0) known,coalesce(r.due,0) due
 from public.subjects s left join questions q on s.id=q.subject_id left join review r on s.id=r.subject_id
 group by s.id,r.cards,r.known,r.due having count(q.question_id)>0 or r.cards>0;
grant select on public.subject_progress to authenticated;
create function public.move_unit(unit uuid,direction int) returns void language plpgsql security invoker set search_path='' as $$
declare current_unit public.units; adjacent public.units; spare int;
begin
 if not public.is_active_admin() or direction not in (-1,1) or direction is null then raise exception 'Invalid move'; end if;
 select * into strict current_unit from public.units where id=unit;
 perform pg_advisory_xact_lock(hashtextextended(current_unit.subject_id::text,1));
 select * into strict current_unit from public.units where id=unit for update;
 select * into adjacent from public.units u where u.subject_id=current_unit.subject_id and (u.unit_number-current_unit.unit_number)*direction>0
 order by abs(u.unit_number-current_unit.unit_number) limit 1 for update;
 if not found then return; end if;
 select max(unit_number)+1 into spare from public.units where subject_id=current_unit.subject_id;
 update public.units set unit_number=spare where id=current_unit.id;
 update public.units set unit_number=current_unit.unit_number where id=adjacent.id;
 update public.units set unit_number=adjacent.unit_number where id=current_unit.id;
end $$;
revoke all on function public.move_unit from public,anon;
grant execute on function public.move_unit to authenticated;
-- Storage enforces the upload size and MIME type independently of the UI.
update storage.buckets set public=false,allowed_mime_types=array['application/pdf'],file_size_limit=least(coalesce(file_size_limit,26214400),26214400)
 where id='bca-notes';
create policy preview_academic on storage.objects for select to authenticated using(bucket_id in ('bca-notes','Bca_notes','most-repeated-questions') and public.is_active_admin());
create index if not exists activity_target_time on public.activity_logs(action,created_at desc);
create index if not exists academic_subject_semester on public.subjects(semester,code);
create index if not exists academic_unit_topics on public.topics(unit_id,title);
create index if not exists notes_topic_published on public.notes(topic_id,created_at desc) where published;
commit;
