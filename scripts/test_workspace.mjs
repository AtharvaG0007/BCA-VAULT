import { PGlite } from "@electric-sql/pglite";
import assert from "node:assert/strict";
import fs from "node:fs";
const db = new PGlite();
const alice = "11111111-1111-4111-8111-111111111111",
  bob = "22222222-2222-4222-8222-222222222222";
const sql = async (q) => (await db.query(q)).rows;
const run = (q) => db.exec(q);
const file = (name) => fs.readFileSync("supabase/migrations/" + name, "utf8");
try {
  await run(`
create role anon;create role authenticated;create role service_role;
create schema auth;create schema storage;
create table storage.buckets(file_size_limit bigint,id text primary key,name text,public boolean,allowed_mime_types text[]);
create table storage.objects(bucket_id text,name text);
alter table storage.objects enable row level security;
grant usage on schema storage to authenticated;
grant select,insert on storage.objects to authenticated;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$select current_setting('request.jwt.claim.sub',true)::uuid$$;
grant usage on schema auth to authenticated,anon;
create table admin_profiles(user_id uuid,role text,status text);
grant select on admin_profiles to authenticated;alter table admin_profiles enable row level security;create policy own_admin on admin_profiles for select using(user_id=auth.uid());
insert into auth.users values('${alice}'),('${bob}');
`);
  await run(
    file("20260825000100_bca_vault_supabase_only.sql").replace(
      "create extension if not exists pgcrypto;",
      "",
    ),
  );
  await run(file("20260831000100_academic_cms_schema.sql"));
  await run(file("20260914000100_notice_board_schema.sql"));
  await run(
    "create table exam_kit_content(id uuid primary key default gen_random_uuid(),subject_id text,storage_bucket text,storage_path text,published boolean); insert into exam_kit_content(subject_id,storage_bucket,storage_path,published) values('foundation','most-repeated-questions','free.pdf',true)",
  );
  await run(
    `insert into profiles(user_id,email,full_name,status) values('${alice}','alice@example.org','Alice','active'),('${bob}','bob@example.org','Bob','active');`,
  );
  for (const name of fs
    .readdirSync("supabase/migrations")
    .filter((n) => n.startsWith("202612") && !n.endsWith("free_quizzes.sql"))
    .sort()) {
    await run(file(name));
    console.log("Applied", name);
  }
  const login = (id) =>
    run(`reset role;set request.jwt.claim.sub='${id}';set role authenticated`);
  await login(alice);
  assert.equal((await sql("select * from semesters")).length, 6);
  assert.equal((await sql("select * from library_catalog")).length, 1);
  await assert.rejects(
    sql("insert into notices(title,message) values('fake','notice')"),
  );
  await assert.rejects(sql("select academic_metrics()"));
  await assert.rejects(
    sql("insert into storage.objects values('bca-notes','academic/abcd.pdf')"),
    /row-level security/,
  );
  await assert.rejects(
    sql("select * from ai_response_cache"),
    /permission denied/,
  );
  await assert.rejects(
    sql("select consume_bca_ai_request(auth.uid(),40,300)"),
    /permission denied/,
  );
  assert.ok((await sql("select * from study_questions")).length >= 12);
  assert.ok((await sql("select * from search_academics('pointer')")).length);
  assert.equal(
    (await sql("update semesters set title='fake' returning *")).length,
    0,
  );
  await assert.rejects(sql("select * from private.challenges"));
  assert.equal((await sql("select * from game_tasks")).length, 30);
  await sql(
    "insert into study_library(note_id,bookmarked) select id,true from library_catalog",
  );
  assert.equal(
    (await sql("select * from student_reading where bookmarked")).length,
    1,
  );
  await assert.rejects(
    sql(
      "insert into game_attempts(game_id,score,max_score,user_id) values('sql',100,100,auth.uid())",
    ),
  );
  await assert.rejects(sql("select submit_game('bad',1,'x')"));
  await assert.rejects(sql("select submit_game('sql',4,'x')"));
  assert.equal(
    (await sql("select submit_game('sql',1,'3') result"))[0].result.score,
    0,
  );
  for (const [i, a] of ["2", "2", "7"].entries())
    assert.equal(
      (await sql(`select submit_game('sql',${i + 1},'${a}') result`))[0].result
        .score,
      100 * (i + 1),
    );
  assert.ok(
    (await sql("select completed_at from student_game_progress"))[0]
      .completed_at,
  );
  await run(
    "insert into study_tasks(title,deadline) values('Review',current_date);insert into study_cards(topic_id,front,back) select id,'secret','answer' from topics limit 1;insert into study_reviews(card_id,known) select id,true from study_cards",
  );
  assert.equal((await sql("select days from study_cards"))[0].days, 1);
  assert.equal((await sql("select known from subject_progress"))[0].known, 1);
  await login(bob);
  assert.equal((await sql("select * from subject_progress")).length, 0);
  assert.equal(
    (await sql("select * from student_reading where bookmarked")).length,
    0,
  );
  await assert.rejects(sql("select move_unit(id,1) from units limit 1"));
  for (const t of [
    "study_cards",
    "study_tasks",
    "study_reviews",
    "student_game_progress",
    "game_attempts",
  ])
    assert.equal((await sql("select * from " + t)).length, 0);
  assert.equal(
    (await sql("select * from search_academics('secret')")).length,
    0,
  );
  await assert.rejects(
    sql(
      `insert into study_tasks(user_id,title,deadline) values('${alice}','fake',current_date)`,
    ),
  );
  for (let i = 0; i < 15; i++) await sql("select submit_game('bits',1,'5')");
  await assert.rejects(sql("select submit_game('bits',1,'5')"), /minute/);
  await run(`reset role;insert into admin_profiles values('${bob}','superadmin','active');set role authenticated;
insert into notes(title,subject_id,storage_bucket,storage_path,published,verified,source,paper_year,resource_type) select 'Test',subject_id,'bca-notes','test.pdf',true,true,'fixture',2020,'paper' from topics limit 1;
insert into study_questions(topic_id,kind,prompt,answer,paper_id,published) select t.id,'short','test','example',n.id,true from topics t join notes n on n.subject_id=t.subject_id where n.verified limit 1;`);
  await login(alice);
  assert.equal((await sql("select * from exam_insights"))[0].appearances, 1);
  await login(bob);
  const first = (
    await sql("select * from units where unit_number=1 limit 1")
  )[0];
  await sql(`select move_unit('${first.id}',1)`);
  assert.equal(
    (await sql(`select unit_number from units where id='${first.id}'`))[0]
      .unit_number,
    2,
  );
  await sql("select academic_metrics()");
  await sql(
    "insert into storage.objects values('bca-notes','academic/abcd.pdf')",
  );
  await assert.rejects(
    sql("insert into storage.objects values('bca-notes','academic/abcd.html')"),
    /row-level security/,
  );
  assert.equal((await sql("select * from storage.objects")).length, 1);
  await sql(
    "insert into notices(title,message,published) values('Exam','Review',true),('Hidden','Draft',false)",
  );
  await sql(
    "insert into notes(title,topic_id,storage_bucket,storage_path,published) select 'Topic note',id,'bca-notes','academic/abcd.pdf',true from topics limit 1",
  );
  assert.equal(
    (
      await sql(
        "select * from notes where title='Topic note' and subject_id is not null and unit_id is not null",
      )
    ).length,
    1,
  );
  await run("update notes set verified=false");
  await login(alice);
  assert.equal((await sql("select * from exam_insights")).length, 0);
  assert.equal((await sql("select * from storage.objects")).length, 0);
  assert.equal((await sql("select * from notices")).length, 1);
  await sql(
    "insert into study_reviews(card_id,known) select id,true from study_cards",
  );
  assert.equal((await sql("select days from study_cards"))[0].days, 6);
  await sql(
    "insert into study_reviews(card_id,known) select id,false from study_cards",
  );
  assert.equal((await sql("select streak from study_cards"))[0].streak, 0);
  console.log(
    "PASS isolation, registration, search, reviews, verified paper counts, game validation and rate limits",
  );
} catch (e) {
  console.error(e.message, e.detail, e.position, e.where);
  process.exitCode = 1;
} finally {
  await db.close();
}
