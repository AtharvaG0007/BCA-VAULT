begin;
-- Original BCA Vault practice, never classified as a university paper.
insert into public.study_questions(topic_id,kind,prompt,answer,explanation,choices,published,source)
select t.id,q.kind,q.prompt,q.answer,q.explanation,q.choices,true,'BCA Vault · original practice'
from (values
('101','Recursion','short','What makes a recursive function terminate?','A reachable base case and a recursive step that approaches it.','Check that each smaller problem eventually satisfies the stop condition.',null::text[]),
('101','Recursion','viva','What does a stack frame retain during a recursive call?','The invocation’s parameters, local state and return information.','Separate frames let the caller resume after the inner call.',null),
('101','Recursion','output','Given f(0)=0 and f(n)=n+f(n-1) for n>0, enter f(4).','10','Unwind 4+3+2+1+0.',null),
('101','Recursion','practical','Write a recursive C function to sum the first n natural numbers. Test n=0, 1 and 5.','unsigned sum(unsigned n) { return n ? n + sum(n-1) : 0; }','Expected results are 0, 1 and 15. Use small inputs to avoid overflow or exhausting the stack.',null),
('101','Pointers, Pointer Arithmetic and Call by Reference','mcq','Which operator takes the address of x in C?','&','&x gives the address. *p reads the object pointed to by p.',array['*','&','%','!']),
('101','Pointers, Pointer Arithmetic and Call by Reference','long','Explain how a C function can change a variable in its caller.','Pass the address by value and write through the pointer. For example, void set(int *p){ *p=7; } called as set(&x) changes x.','The pointer is copied. The object it refers to is shared. Ensure the pointer is valid before writing.',null),
('103','Hardware and Software','viva','How do hardware and software differ?','Hardware is physical equipment. Software consists of instructions and related data.','A processor executes a program.',null),
('103','Hardware and Software','short','Give an example of system software.','An operating system.','It manages hardware resources for applications.',null),
('104','Listening Skills','practical','Summarise a classmate’s explanation in one sentence and ask a clarifying question.','Restate the key point in your own words, then check one assumption.','Compare your summary with the speaker’s intended meaning.',null),
('104','Barriers to Communication','short','How can jargon interfere with communication?','Unfamiliar terminology can prevent a listener from understanding the intended message.','Define technical terms or use a familiar example.',null),
('105','JavaScript Basics','output','What does console.log(2 + 3 * 4) print?','14','Multiplication has higher precedence than addition.',null),
('105','JavaScript Basics','mcq','Which declaration creates a block-scoped variable that can be reassigned?','let','const disallows reassignment and var is function scoped.',array['var','let','const']),
('105','JavaScript Functions','viva','How do you pass a function as a callback?','Pass its reference without invoking it.','Use save, rather than save(), when the caller expects a function.',null)
) q(code,topic,kind,prompt,answer,explanation,choices)
join public.subjects s on s.code=q.code join public.topics t on t.subject_id=s.id and t.title=q.topic
where not exists(select from public.study_questions existing where existing.topic_id=t.id and existing.prompt=q.prompt);
-- Enforce valid topic ancestry for new and reclassified materials.
create function private.check_academic_path() returns trigger language plpgsql set search_path='' as $$
declare subj record;
begin
 if new.topic_id is null then return new; end if;
 select s.*,t.unit_id into subj from public.topics t join public.units u on u.id=t.unit_id and u.subject_id=t.subject_id join public.subjects s on s.id=t.subject_id where t.id=new.topic_id;
 if subj.id is null then raise exception 'Check the topic and unit'; end if;
 if tg_table_name='notes' then
 new.subject_id:=subj.id;new.subject:=subj.title;new.semester:=subj.semester;new.unit_id:=subj.unit_id;
 elsif new.paper_id is not null and not exists(select from public.notes n where n.id=new.paper_id and n.verified and n.resource_type='paper' and n.subject_id=subj.id) then
 raise exception 'Choose a verified paper from this subject';
 end if;
 return new;
end $$;
create trigger note_path before insert or update of topic_id on public.notes for each row execute function private.check_academic_path();
create trigger question_path before insert or update of topic_id,paper_id on public.study_questions for each row execute function private.check_academic_path();
create function public.academic_metrics() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not exists(select from public.admin_profiles where user_id=auth.uid() and role='superadmin' and status='active') then raise exception 'Administrator required'; end if;
 return jsonb_build_object('Published resources',(select count(*) from public.notes where published),
 'Library files',(select count(*) from storage.objects where bucket_id in ('bca-notes','Bca_notes','most-repeated-questions')),
 'AI requests · 24h',(select count(*) from public.activity_logs where action='ai_learning_question' and created_at>=now()-interval '24 hours'),
 'AI fallbacks · 24h',(select count(*) from public.activity_logs where action='ai_unavailable' and created_at>=now()-interval '24 hours'),
 'Arcade attempts · 24h',(select count(*) from public.game_attempts where created_at>=now()-interval '24 hours'));
end $$;
revoke all on function public.academic_metrics from public,anon;
grant execute on function public.academic_metrics to authenticated;
commit;
