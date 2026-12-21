begin;
create table public.semesters (
 number smallint primary key check(number between 1 and 6),
 title text not null check(length(trim(title)) between 1 and 100),
 source text, verified boolean not null default false,
 check(not verified or nullif(trim(source),'') is not null)
);
insert into public.semesters(number,title) select n,'Semester '||n from generate_series(1,6) n;
alter table public.semesters enable row level security;
grant select,insert,update on public.semesters to authenticated;
create policy semester_read on public.semesters for select to authenticated using(true);
create policy semester_manage on public.semesters for all to authenticated using(public.is_active_admin()) with check(public.is_active_admin());
grant select,insert,update on public.subjects, public.units, public.topics to authenticated;
alter table public.notes alter column bundle_id drop not null,
 add column resource_type text not null default 'note' check(resource_type in ('note','revision','paper','practical')),
 add column source text, add column paper_year int check(paper_year between 1900 and 2200),
 add column verified boolean not null default false,
 add column file_bytes bigint check(file_bytes>0),
 add constraint note_verification check(not verified or (nullif(trim(source),'') is not null and
 (resource_type <> 'paper' or (paper_year is not null and subject_id is not null))));
create index notes_library on public.notes(semester,subject_id,created_at desc) where published;
drop policy if exists notes_select_registered_students_notes_only on public.notes;
create policy free_library on public.notes for select to authenticated using(
 published and status='published' and exists(select from public.profiles where user_id=auth.uid() and status::text in ('active','inactive')));
create policy library_visibility on public.notes as restrictive for select to authenticated using(
 public.is_active_admin() or (published and status='published' and exists(select from public.profiles where user_id=auth.uid() and status::text in ('active','inactive'))));
-- Private uploads. Client reads use only the authenticated signer.
insert into storage.buckets(id,name,public,allowed_mime_types) values('bca-notes','bca-notes',false,array['application/pdf']) on conflict(id) do nothing;
create policy academic_upload on storage.objects for insert to authenticated with check(
 bucket_id='bca-notes' and public.is_active_admin() and name ~ '^academic/[a-f0-9-]+\.pdf$');
create policy private_academic_files on storage.objects as restrictive for select to anon,authenticated
 using(bucket_id not in ('bca-notes','Bca_notes') or (auth.uid() is not null and public.is_active_admin()));

create table public.study_questions (
 id uuid primary key default gen_random_uuid(), topic_id uuid not null references public.topics,
 kind text not null check(kind in ('short','long','mcq','viva','practical','output','flashcard')),
 prompt text not null check(length(trim(prompt)) between 1 and 4000),
 answer text not null check(length(trim(answer)) between 1 and 8000),
 explanation text, choices text[], paper_id uuid references public.notes, source text,
 published boolean not null default false, created_at timestamptz default now(),
 check(kind <> 'mcq' or (choices is not null and cardinality(choices) between 2 and 8 and answer=any(choices)))
);
create index question_topic on public.study_questions(topic_id,kind);
create index paper_questions on public.study_questions(paper_id);
alter table public.study_questions enable row level security;
grant select,insert,update on public.study_questions to authenticated;
create policy edit_questions on public.study_questions for all to authenticated using(public.is_active_admin()) with check(public.is_active_admin());
create policy read_questions on public.study_questions for select to authenticated using(
 published and exists(select from public.topics t join public.units u on u.id=t.unit_id join public.subjects s on s.id=u.subject_id
 where t.id=topic_id and t.subject_id=s.id and s.status='published' and u.status='published' and t.status='published'
 and (paper_id is null or exists(select from public.notes n where n.id=paper_id and n.resource_type='paper' and n.verified and n.published and n.subject_id=s.id))));
create view public.exam_insights with(security_invoker=true) as
 with papers as (select * from public.notes where published and status='published' and resource_type='paper' and verified and paper_year<=extract(year from now())),
 totals as (select subject_id,count(*) papers_analysed,array_agg(distinct paper_year order by paper_year) years from papers group by subject_id)
 select p.subject_id,t.unit_id,t.id topic_id,t.title,u.title unit_title,q.kind,count(distinct p.id) appearances,count(*) questions,a.papers_analysed,a.years
 from papers p join public.study_questions q on q.paper_id=p.id and q.published
 join public.topics t on t.id=q.topic_id and t.subject_id=p.subject_id
 join public.units u on u.id=t.unit_id and u.subject_id=t.subject_id
 join totals a on a.subject_id=p.subject_id
 group by p.subject_id,t.unit_id,t.id,u.title,q.kind,a.papers_analysed,a.years;
grant select on public.exam_insights to authenticated;

create table public.study_tasks (
 id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users on delete cascade,
 subject_id uuid references public.subjects, title text not null check(length(trim(title)) between 1 and 240), deadline date not null, done boolean not null default false);
create table public.study_cards (
 id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users on delete cascade,
 topic_id uuid not null references public.topics, front text not null check(length(trim(front)) between 1 and 1000),
 back text not null check(length(trim(back)) between 1 and 4000),
 due timestamptz not null default now(), streak int not null default 0 check(streak>=0), days int not null default 0 check(days between 0 and 365),
 unique(user_id,id));
create table public.study_reviews (
 id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users on delete cascade,
 card_id uuid not null, known boolean not null, created_at timestamptz not null default now(),
 foreign key(user_id,card_id) references public.study_cards(user_id,id) on delete cascade);
create table public.study_library (
 user_id uuid not null default auth.uid() references auth.users on delete cascade,note_id uuid not null references public.notes on delete cascade,
 bookmarked boolean not null default false, viewed_at timestamptz,primary key(user_id,note_id));
create table public.study_results (
 id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users on delete cascade,
 question_id uuid not null references public.study_questions, correct boolean not null, created_at timestamptz not null default now());
create index tasks_due on public.study_tasks(user_id,deadline);
create index cards_due on public.study_cards(user_id,due);
create index review_history on public.study_reviews(user_id,created_at desc);
create index result_history on public.study_results(user_id,created_at desc);
create index recent_library on public.study_library(user_id,viewed_at desc);
do $$ declare tab text;
begin
 foreach tab in array array['study_tasks','study_cards','study_reviews','study_library','study_results'] loop
 execute format('alter table public.%I enable row level security',tab);
 execute format('revoke all on public.%I from anon,authenticated',tab);
 execute format('grant select,insert on public.%I to authenticated',tab);
 execute format('create policy owner on public.%I for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid())',tab);
 end loop;
end $$;
grant update,delete on public.study_tasks,public.study_library to authenticated;
create function private.schedule_review() returns trigger language plpgsql security definer set search_path='' as $$
begin
 update public.study_cards set
 streak=case when new.known then streak+1 else 0 end,
 days=case when not new.known then 0 when streak=0 then 1 when streak=1 then 6 else least(365,round(days*2.5)::int) end
 where id=new.card_id and user_id=new.user_id;
 update public.study_cards set due=now()+case when new.known then days*interval '1 day' else interval '10 minutes' end
 where id=new.card_id and user_id=new.user_id;
 return new;
end $$;
create trigger schedule after insert on public.study_reviews for each row execute function private.schedule_review();
create policy manage_arcade on public.learning_games for all to authenticated using(public.is_active_admin()) with check(public.is_active_admin());
grant update(published,title,description) on public.learning_games to authenticated;
commit;
