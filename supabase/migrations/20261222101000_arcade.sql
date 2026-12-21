begin;
insert into public.learning_games(id,title,description,semester,subject_code,game_type,published) values
 ('java','Java dispatch','Predict how Java evaluates expressions.',2,'202','puzzle',true),
 ('python','Python slices','Trace a list or a string.',2,'204','puzzle',true),
 ('sql','SQL result lab','Calculate the result of a query.',2,'201','puzzle',true),
 ('dbms','Relationship lab','Reason about keys and relationships.',2,'201','puzzle',true),
 ('os','Scheduling desk','Schedule jobs on one CPU.',2,'203','simulation',true),
 ('bits','Binary workshop','Convert and combine binary numbers.',1,'103','puzzle',true),
 ('security','Security decisions','Choose the safest response.',2,'205','puzzle',true)
 on conflict(id) do nothing;
create table private.challenges(
 game_id text references public.learning_games, level int check(level between 1 and 3),
 task text not null, solution text not null, reason text not null,primary key(game_id,level));
revoke all on private.challenges from public,anon,authenticated;
insert into private.challenges values
('c-pointer-memory-lab',1,'x = 7 at address 100. p = &x. Enter *p.','7','Dereferencing reads the value at 100.'),
('c-pointer-memory-lab',2,'int a[] = {4,8,12}; int *p=a; ++p; *p += 3; Enter a[1].','11','Advancing by one int reaches 8. Adding 3 writes 11.'),
('c-pointer-memory-lab',3,'int a[4] begins at byte 500. Each int occupies 4 bytes. p=&a[3]; p-=2; Enter the byte address in p.','504','Index 3 minus 2 is 1. Offset one int from 500.'),
('c-recursion-stack-quest',1,'f(n) calls f(n-1) until n==0. Count calls including f(3) and the base case.','4','Frames are 3, 2, 1 and 0.'),
('c-recursion-stack-quest',2,'f(0)=1. f(n)=n*f(n-1). Unwind f(4).','24','Multiply 4 × 3 × 2 × 1 × 1.'),
('c-recursion-stack-quest',3,'f(n) returns n for n<2, else calls f(n-1) and f(n-2). Count all calls from f(4) without caching.','9','Call counts are 1,1,3,5,9 because each branch adds its own frame.'),
('web-dom-bug-hunt',1,'<p id="out">. Replace ? in querySelector("?") with an ID selector.','#out','An ID selector begins with #.'),
('web-dom-bug-hunt',2,'Fix immediate execution. Replace ? in button.addEventListener("click", ?) using the named function save.','save','Pass the function reference without parentheses.'),
('web-dom-bug-hunt',3,'A form reloads on submit. Enter the method name in event.?() to cancel the default action.','preventDefault','preventDefault cancels submission. Stopping propagation alone does not.'),
('java',1,'Java: enter the value of 7/2 using int operands.','3','Integer division truncates.'),
('java',2,'Java: enter the output of System.out.print("A"+1+2);','A12','Concatenation runs left to right.'),
('java',3,'A declares method f returning 1. B extends A and overrides f returning 2. A x=new B(); Enter x.f().','2','Instance methods dispatch on the runtime class.'),
('python',1,'Enter the value of [2,4,6][-1].','6','Negative indices count from the end.'),
('python',2,'Enter "vault"[1:4] without quotes.','aul','Index 4 is excluded.'),
('python',3,'Enter "abcdef"[::-2] without quotes.','fdb','Step backward two places starting at f.'),
('sql',1,'Column x holds 1, NULL, 2. SELECT count(x) FROM t returns?','2','COUNT(column) ignores NULL.'),
('sql',2,'x holds 1,1,2,NULL. SELECT count(distinct x) FROM t returns?','2','Two distinct non-null values remain.'),
('sql',3,'A has keys 1,1,2 and B has keys 1,1,1,2. Count rows of an inner join on equality of keys.','7','Each matching pair contributes a row. 2×3 + 1×1.'),
('dbms',1,'Which key uniquely identifies each row by design? Enter primary or foreign.','primary','The primary key is unique and non-null.'),
('dbms',2,'One class has many students. Each student has one class. Which table holds the foreign key? Enter class or student.','student','The many side references the one side.'),
('dbms',3,'3 students each attend all 4 courses. How many distinct student-course rows belong in the junction table?','12','Each pair is a separate relationship.'),
('os',1,'FCFS jobs A=3, B=4 arrive together in that order. How long does B wait?','3','B waits until A completes.'),
('os',2,'Shortest job first: bursts 7,2,3 arrive together. When does the longest job start?','5','Run 2 then 3 before 7.'),
('os',3,'Round robin quantum 2. A=5,B=3 arrive at 0 in that order. No overhead. When does B finish?','7','A 0–2, B 2–4, A 4–6, B 6–7.'),
('bits',1,'Convert binary 101 to decimal.','5','4 + 1.'),
('bits',2,'Enter 1100 AND 1010 in binary.','1000','Only the first bit is set in both.'),
('bits',3,'Enter decimal -3 in four-bit two’s complement.','1101','Invert 0011 and add one.'),
('security',1,'Unexpected sign-in link asks for your password. Enter report or open.','report','Use a known official reporting channel.'),
('security',2,'A project member leaves. Enter revoke or retain for their access.','revoke','Remove privileges when the need ends.'),
('security',3,'Which principle grants only required permissions? Enter least privilege or shared access.','least privilege','Limiting privileges reduces exposure.');
create view public.game_tasks as select c.game_id,c.level,c.task from private.challenges c join public.learning_games g on g.id=c.game_id where g.published;
revoke all on public.game_tasks from public,anon,authenticated;
grant select on public.game_tasks to authenticated;
create function public.submit_game(p_game text,p_level int,p_answer text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); c private.challenges; points int;
begin
 if uid is null or not exists(select from public.profiles where user_id=uid and status::text='active') then raise exception 'Registration required'; end if;
 if p_answer is null or length(trim(p_answer)) not between 1 and 120 then raise exception 'Invalid answer'; end if;
 select ch.* into strict c from private.challenges ch join public.learning_games g on g.id=ch.game_id
 where g.published and ch.game_id=p_game and ch.level=p_level;
 perform pg_advisory_xact_lock(hashtextextended(uid::text,0));
 if (select count(*) from public.game_attempts where user_id=uid and created_at>now()-interval '1 minute')>=15 then raise exception 'Take a minute before trying again'; end if;
 points:=case when trim(p_answer)=c.solution then 100*p_level else 0 end;
 insert into public.game_attempts(user_id,game_id,score,max_score,answers) values(uid,p_game,points,100*p_level,jsonb_build_object('level',p_level,'answer',p_answer));
 insert into public.student_game_progress as p(user_id,game_id,best_score,attempts,completed_at)
 values(uid,p_game,points,1,case when (select count(distinct answers->>'level') from public.game_attempts where game_id=p_game and user_id=uid and score>0)>=3 then now() end)
 on conflict(user_id,game_id) do update set best_score=greatest(p.best_score,excluded.best_score),attempts=p.attempts+1,completed_at=coalesce(p.completed_at,excluded.completed_at),updated_at=now();
 return jsonb_build_object('score',points,'reason',c.reason,'answer',c.solution);
end $$;
revoke all on function public.submit_game(text,int,text) from public,anon;
grant execute on function public.submit_game(text,int,text) to authenticated;
commit;
