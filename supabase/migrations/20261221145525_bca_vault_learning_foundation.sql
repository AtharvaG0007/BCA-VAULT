-- BCA Vault: free learning infrastructure foundation
-- Creates shared AI response cache, durable usage accounting and game progress.
-- Historical payment and entitlement tables are intentionally untouched.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists public.ai_response_cache (
  cache_key text primary key,
  response_text text not null,
  provider text not null,
  model text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index if not exists ai_response_cache_expires_idx on public.ai_response_cache (expires_at);
alter table public.ai_response_cache enable row level security;
revoke all on public.ai_response_cache from anon, authenticated;
grant all on public.ai_response_cache to service_role;

create table if not exists public.ai_request_windows (
  user_id uuid primary key references auth.users(id) on delete cascade,
  window_started_at timestamptz not null default now(),
  request_count integer not null default 0 check (request_count >= 0),
  updated_at timestamptz not null default now()
);
alter table public.ai_request_windows enable row level security;
revoke all on public.ai_request_windows from anon, authenticated;
grant all on public.ai_request_windows to service_role;

create or replace function private.consume_bca_ai_request(
  p_user_id uuid,
  p_limit integer default 40,
  p_window_seconds integer default 300
) returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_started timestamptz;
  v_count integer;
begin
  if p_user_id is null or p_limit < 1 or p_window_seconds < 1 then
    return false;
  end if;

  insert into public.ai_request_windows(user_id, window_started_at, request_count)
  values (p_user_id, now(), 1)
  on conflict (user_id) do nothing;

  select window_started_at, request_count
    into v_started, v_count
    from public.ai_request_windows
   where user_id = p_user_id
   for update;

  if now() >= v_started + make_interval(secs => p_window_seconds) then
    update public.ai_request_windows
       set window_started_at = now(), request_count = 1, updated_at = now()
     where user_id = p_user_id;
    return true;
  end if;

  if v_count >= p_limit then
    return false;
  end if;

  update public.ai_request_windows
     set request_count = request_count + 1, updated_at = now()
   where user_id = p_user_id;
  return true;
end;
$$;
revoke all on function private.consume_bca_ai_request(uuid, integer, integer) from public, anon, authenticated;
grant usage on schema private to service_role;
grant execute on function private.consume_bca_ai_request(uuid, integer, integer) to service_role;

-- PostgREST can call the exposed public wrapper while the implementation remains private.
create or replace function public.consume_bca_ai_request(
  p_user_id uuid,
  p_limit integer default 40,
  p_window_seconds integer default 300
) returns boolean
language sql
security definer
set search_path = ''
as $$
  select private.consume_bca_ai_request(p_user_id, p_limit, p_window_seconds);
$$;
revoke all on function public.consume_bca_ai_request(uuid, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_bca_ai_request(uuid, integer, integer) to service_role;

create table if not exists public.learning_games (
  id text primary key,
  title text not null,
  description text not null,
  subject_code text not null,
  semester smallint not null check (semester between 1 and 6),
  game_type text not null check (game_type in ('concept','puzzle','simulation','arcade','multiplayer')),
  estimated_minutes smallint not null default 10 check (estimated_minutes between 1 and 90),
  difficulty text not null default 'beginner' check (difficulty in ('beginner','intermediate','advanced')),
  published boolean not null default false,
  config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists learning_games_catalog_idx
  on public.learning_games (semester, subject_code, published);

create table if not exists public.student_game_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  game_id text not null references public.learning_games(id) on delete cascade,
  best_score integer not null default 0 check (best_score >= 0),
  attempts integer not null default 0 check (attempts >= 0),
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, game_id)
);

create table if not exists public.game_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  game_id text not null references public.learning_games(id) on delete cascade,
  score integer not null check (score >= 0),
  max_score integer not null check (max_score > 0 and score <= max_score),
  duration_seconds integer not null default 0 check (duration_seconds between 0 and 7200),
  answers jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists game_attempts_user_created_idx
  on public.game_attempts (user_id, created_at desc);
create index if not exists game_attempts_game_created_idx
  on public.game_attempts (game_id, created_at desc);

alter table public.learning_games enable row level security;
alter table public.student_game_progress enable row level security;
alter table public.game_attempts enable row level security;

drop policy if exists "Published BCA games are readable by signed-in students" on public.learning_games;
create policy "Published BCA games are readable by signed-in students"
  on public.learning_games for select to authenticated
  using (published = true);

drop policy if exists "Students can read their own game progress" on public.student_game_progress;
create policy "Students can read their own game progress"
  on public.student_game_progress for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Students can read their own game attempts" on public.game_attempts;
create policy "Students can read their own game attempts"
  on public.game_attempts for select to authenticated
  using ((select auth.uid()) = user_id);

insert into public.learning_games
  (id, title, description, subject_code, semester, game_type, estimated_minutes, difficulty, published, config)
values
  ('c-pointer-memory-lab', 'Pointer Memory Lab', 'Trace addresses, dereferencing and pointer changes in a safe visual memory challenge.', 'APDC', 1, 'simulation', 12, 'beginner', true,
   '{"topics":["Pointers","Address-of operator","Dereference operator","Pointer arithmetic"],"learning_objective":"Explain how a pointer stores and accesses a memory address.","scoring":"correctness"}'::jsonb),
  ('c-recursion-stack-quest', 'Recursion Stack Quest', 'Predict function calls, base cases and stack unwinding to solve recursion puzzles.', 'APDC', 1, 'puzzle', 10, 'beginner', true,
   '{"topics":["Recursion","Base case","Recursive case","Stack frames"],"learning_objective":"Trace recursive calls and identify the stopping condition.","scoring":"correctness"}'::jsonb),
  ('web-dom-bug-hunt', 'DOM Bug Hunt', 'Find and fix beginner DOM selection and event-handling mistakes in short snippets.', 'CSWT', 1, 'arcade', 12, 'beginner', true,
   '{"topics":["DOM","querySelector","Events","Form validation"],"learning_objective":"Connect DOM selection and event handlers to visible page behaviour.","scoring":"correctness"}'::jsonb)
on conflict (id) do update set
  title = excluded.title,
  description = excluded.description,
  subject_code = excluded.subject_code,
  semester = excluded.semester,
  game_type = excluded.game_type,
  estimated_minutes = excluded.estimated_minutes,
  difficulty = excluded.difficulty,
  config = excluded.config,
  updated_at = now();

-- Writes are intentionally server-only. A later game-submit Edge Function must
-- validate answers and calculate scores before writing attempts/progress.
revoke insert, update, delete on public.learning_games from anon, authenticated;
revoke insert, update, delete on public.student_game_progress from anon, authenticated;
revoke insert, update, delete on public.game_attempts from anon, authenticated;
grant all on public.learning_games, public.student_game_progress, public.game_attempts to service_role;
grant select on public.learning_games to authenticated;
grant select on public.student_game_progress to authenticated;
grant select on public.game_attempts to authenticated;
