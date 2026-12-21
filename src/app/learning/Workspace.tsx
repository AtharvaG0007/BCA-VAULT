import { useState, useEffect, lazy, Suspense } from "react";
import { Link, useLocation, useParams, useSearchParams } from "react-router";
import { supabase as db } from "@/lib/supabase/client";
import { useAuth } from "../components/auth/AuthContext";
import {
  empty,
  filter,
  Filters,
  Pager,
  Row,
  run,
  Scope,
  useRows,
} from "./shared";
import "./study.css";
const Practice = lazy(() => import("./Practice"));
const sections: Record<string, string> = {
  dashboard: "My studies",
  syllabus: "Syllabus",
  notes: "Library",
  search: "Search",
  exam: "Exam practice",
  quiz: "Quizzes",
  insights: "Exam Insights",
  viva: "Viva & practicals",
  cards: "Flashcards",
  planner: "Planner",
  arcade: "Arcade",
  assistant: "Tutor",
  notices: "Notices",
};
export default function Workspace() {
  const { appUser, logout } = useAuth(),
    { pathname } = useLocation(),
    { sem } = useParams(),
    [params, set] = useSearchParams();
  const page = sem
    ? "syllabus"
    : pathname === "/pyq/analysis"
      ? "insights"
      : pathname === "/pyq"
        ? "notes"
        : pathname.split("/").pop() || "dashboard";
  const f = {
    semester: Number(
      params.get("s") ??
        sem ??
        (page === "search" || pathname === "/notes" || pathname === "/pyq"
          ? 0
          : appUser?.semester || 1),
    ),
    subjectId: params.get("subject") || "",
    unitId: params.get("unit") || "",
    topicId: params.get("topic") || "",
  };
  const id = params.get("id") || "";
  function change(s: Scope) {
    set(paramsFor(s));
  }
  return (
    <div className="vault shell">
      <aside>
        <Link className="brand" to="/app/dashboard">
          BCA Vault
        </Link>
        <nav>
          {Object.entries(sections).map(([key, title]) => (
            <Link
              key={key}
              aria-current={key === page ? "page" : undefined}
              to={"/app/" + key + (key === "search" ? "" : "?" + paramsFor(f))}
            >
              {title}
            </Link>
          ))}
        </nav>
        <button className="plain" onClick={() => void logout()}>
          Sign out
        </button>
      </aside>
      <main>
        <small>BCA / {appUser?.name}</small>
        <h1>{sections[page] || "My studies"}</h1>
        {!["dashboard", "notices", "arcade"].includes(page) && (
          <Filters f={f} change={change} />
        )}
        <Suspense fallback="Opening…">
          <div key={page + JSON.stringify(f) + id}>
            {page === "notes" ? (
              <Library f={f} id={id} papers={pathname === "/pyq"} />
            ) : page === "syllabus" || page === "search" ? (
              <Directory f={f} search={page === "search"} />
            ) : page === "notices" ? (
              <Notices />
            ) : [
                "exam",
                "viva",
                "cards",
                "arcade",
                "planner",
                "assistant",
                "insights",
              ].includes(page) ? (
              <Practice page={page} f={f} id={id} />
            ) : (
              <Dashboard />
            )}
          </div>
        </Suspense>
      </main>
    </div>
  );
}
function paramsFor(f: Scope) {
  return new URLSearchParams({
    s: String(f.semester),
    subject: f.subjectId,
    unit: f.unitId,
    topic: f.topicId,
  });
}
function Directory({ f, search }: { f: Scope; search: boolean }) {
  const [q, type] = useState(""),
    [term, find] = useState(""),
    [page, set] = useState(0);
  useEffect(() => {
    const timer = setTimeout(() => {
      find(q.trim());
      set(0);
    }, 300);
    return () => clearTimeout(timer);
  }, [q]);
  const kind = f.unitId ? "topic" : f.subjectId ? "unit" : "subject";
  const { rows, state } = useRows([term, page], (signal) =>
    search
      ? db
          .rpc("search_academics", {
            term,
            sem: f.semester || null,
            subject: f.subjectId || null,
            skip_rows: page * 20,
          })
          .abortSignal(signal)
      : filter(db.from("academic_index").select("*").eq("kind", kind), f)
          .order("title")
          .range(page * 20, page * 20 + 19)
          .abortSignal(signal),
  );
  return (
    <>
      {search && (
        <input
          type="search"
          aria-label="Search academic resources"
          placeholder="Search subjects, notes, questions and cards"
          maxLength={100}
          value={q}
          onChange={(e) => type(e.target.value)}
        />
      )}
      <p role="status">
        {search && !term ? "Type a keyword to search." : state}
      </p>
      {rows.map((r) => {
        const academic = ["subject", "unit", "topic"].includes(r.kind);
        const dest = academic
          ? "syllabus"
          : ["note", "revision", "paper", "practical PDF"].includes(r.kind)
            ? "notes"
            : r.kind === "card"
              ? "cards"
              : ["viva", "practical", "output"].includes(r.kind)
                ? "viva"
                : "exam";
        const p = paramsFor({
          semester: r.semester || 0,
          subjectId: r.subject_id || "",
          unitId: r.unit_id || "",
          topicId: r.topic_id || "",
        });
        if (!academic) p.set("id", r.id);
        return (
          <article className="entry" key={r.id}>
            <small>
              Semester {r.semester} · {r.kind}
            </small>
            <h2>
              <Link to={"/app/" + dest + "?" + p}>{r.title}</Link>
            </h2>
            <p>{r.detail}</p>
            {academic && (
              <div className="row">
                {["notes", "exam", "viva", "assistant"].map((d) => (
                  <Link key={d} to={"/app/" + d + "?" + p}>
                    {sections[d]}
                  </Link>
                ))}
              </div>
            )}
          </article>
        );
      })}
      <Pager page={page} set={set} more={rows.length === 20} />
    </>
  );
}
function Library({ f, id, papers }: { f: Scope; id: string; papers: boolean }) {
  const [query, search] = useState(""),
    [keyword, find] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => {
      find(query.trim());
      set(0);
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);
  const [page, set] = useState(0),
    [kind, choose] = useState(papers ? "paper" : ""),
    [url, open] = useState(""),
    [busy, wait] = useState(false);
  const { rows, state, reload } = useRows([page, kind, keyword], (signal) => {
    let query = filter(db.from("student_reading").select("*"), f);
    if (id) query = query.eq("id", id);
    if (kind) query = query.eq("resource_type", kind);
    if (keyword) query = query.ilike("title", "%" + keyword + "%");
    return query
      .order("created_at", { ascending: false })
      .range(page * 12, page * 12 + 11)
      .abortSignal(signal);
  });
  async function read(note_id: string) {
    wait(true);
    open("");
    await run(
      db.functions.invoke("student-note-signed-url", {
        body: { noteId: note_id },
      }),
      (data) => {
        if (!data?.signedUrl) throw Error("PDF unavailable");
        open(data.signedUrl);
        void run(
          db
            .from("study_library")
            .upsert(
              { note_id, viewed_at: new Date().toISOString() },
              { onConflict: "user_id,note_id" },
            ),
        );
      },
    );
    wait(false);
  }
  return (
    <>
      <input
        aria-label="Search document titles"
        placeholder="Search document titles"
        maxLength={100}
        value={query}
        onChange={(e) => search(e.target.value)}
      />
      <div className="row">
        <select
          aria-label="Resource type"
          value={kind}
          onChange={(e) => {
            choose(e.target.value);
            set(0);
          }}
        >
          <option value="">All resources</option>
          {["note", "revision", "paper", "practical"].map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        <Link to="/app/search">Search library</Link>
      </div>
      {url && (
        <section>
          <div className="row">
            <a className="action" target="_blank" rel="noreferrer" href={url}>
              Open PDF
            </a>
            <a href={url + "&download=study.pdf"}>Download</a>
            <button onClick={() => open("")}>Close</button>
          </div>
          <iframe title="PDF reader" src={url} width="100%" height="540" />
        </section>
      )}
      <h2>Recently added</h2>
      <p role="status">{busy ? "Preparing secure PDF…" : state}</p>
      {rows.map((n) => {
        const marked = n.bookmarked;
        return (
          <article className="entry" key={n.id}>
            <small>
              {n.subject} · {n.resource_type} {n.paper_year} · PDF{" "}
              {n.file_bytes ? Math.ceil(n.file_bytes / 1024) + " KB" : ""} ·{" "}
              {n.verified ? "Verified" : "Study material"} {n.source}
            </small>
            <h2>{n.title}</h2>
            <p>{n.description}</p>
            <div className="row">
              <button disabled={busy} onClick={() => void read(n.id)}>
                Read PDF
              </button>
              <button
                aria-pressed={!!marked}
                onClick={() =>
                  void run(
                    db
                      .from("study_library")
                      .upsert(
                        { note_id: n.id, bookmarked: !marked },
                        { onConflict: "user_id,note_id" },
                      ),
                    reload,
                  )
                }
              >
                {marked ? "Remove bookmark" : "Bookmark"}
              </button>
            </div>
          </article>
        );
      })}
      <Pager page={page} set={set} more={rows.length === 12} />
    </>
  );
}
function Notices({ compact = false }) {
  const [page, set] = useState(0);
  const { rows, state } = useRows(page, (signal) =>
    db
      .from("notices")
      .select("title,id,message,created_at,notice_type")
      .eq("published", true)
      .neq("notice_type", "payment")
      .order("created_at", { ascending: false })
      .range(page * 12, compact ? 2 : page * 12 + 11)
      .abortSignal(signal),
  );
  return (
    <>
      <p>{state}</p>
      {rows.map((n) => (
        <article key={n.id} className="entry">
          <small>
            {new Date(n.created_at).toLocaleDateString()} · {n.notice_type}
          </small>
          <h3>{n.title}</h3>
          <p>{n.message}</p>
        </article>
      ))}
      <Pager page={page} set={set} more={!compact && rows.length === 12} />
    </>
  );
}
function Dashboard() {
  const { appUser } = useAuth();
  const progress = useRows("", (s) =>
    db
      .from("subject_progress")
      .select("*")
      .order("semester")
      .limit(50)
      .abortSignal(s),
  );
  const tasks = useRows("", (s) =>
    db
      .from("study_tasks")
      .select("*")
      .eq("done", false)
      .order("deadline")
      .limit(5)
      .abortSignal(s),
  );
  const recent = useRows("", (s) =>
    db
      .from("student_reading")
      .select("id,title,subject,viewed_at")
      .not("viewed_at", "is", null)
      .order("viewed_at", { ascending: false })
      .limit(5)
      .abortSignal(s),
  );
  const saved = useRows("", (s) =>
    db
      .from("student_reading")
      .select("id,title,subject,viewed_at")
      .eq("bookmarked", true)
      .limit(20)
      .abortSignal(s),
  );
  const games = useRows("", (s) =>
    db
      .from("student_game_progress")
      .select("*,learning_games(title)")
      .order("updated_at", { ascending: false })
      .limit(10)
      .abortSignal(s),
  );
  const results = useRows("", (s) =>
    db
      .from("study_results")
      .select("correct,study_questions(prompt)")
      .order("created_at", { ascending: false })
      .limit(20)
      .abortSignal(s),
  );
  const due = useRows("", (s) =>
    db
      .from("study_cards")
      .select("front,id")
      .lte("due", new Date().toISOString())
      .order("due")
      .limit(3)
      .abortSignal(s),
  );
  return (
    <>
      <div className="row">
        <Link className="action" to="/app/syllabus">
          Semester {appUser?.semester} syllabus
        </Link>
        <Link to="/app/planner?s=0">Plan your week</Link>
      </div>
      <h2>Upcoming tasks</h2>
      {tasks.state}
      {tasks.rows.map((t) => (
        <p key={t.id}>
          {t.deadline} · {t.title}
        </p>
      ))}
      <h2>Subject progress</h2>
      {progress.rows.length === 0 ? (
        <p>
          Complete a practice question or add a flashcard to track your progress
          here.
        </p>
      ) : (
        progress.rows.map((r) => (
          <article className="entry" key={r.id}>
            <Link to={"/app/exam?s=" + r.semester + "&subject=" + r.id}>
              {r.title}
            </Link>
            <p>
              {r.correct}/{r.attempted} latest answers correct · {r.known}/
              {r.cards} flashcards known
            </p>
            {r.due > 0 && (
              <Link to={"/app/cards?s=" + r.semester + "&subject=" + r.id}>
                Review {r.due} due cards
              </Link>
            )}
          </article>
        ))
      )}
      <h2>Revision</h2>
      {due.rows.map((c) => (
        <p key={c.id}>
          <Link to={"/app/cards?s=0&id=" + c.id}>{c.front}</Link>
        </p>
      ))}
      {results.rows.length ? (
        <>
          <p>
            {results.rows.filter((r) => r.correct).length} of your last{" "}
            {results.rows.length} practice responses marked correct.
          </p>
          {results.rows
            .filter((r) => !r.correct)
            .slice(0, 3)
            .map((r, i) => (
              <p key={i}>Review · {r.study_questions?.prompt}</p>
            ))}
        </>
      ) : (
        <Link to="/app/exam">Start a practice session</Link>
      )}
      {[recent, saved].map((list, i) => (
        <section key={i}>
          <h2>{i ? "Bookmarks" : "Continue reading"}</h2>
          {list.state}
          {list.rows.map((n) => (
            <p key={n.id}>
              <Link to={"/app/notes?s=0&id=" + n.id}>
                {n.subject} · {n.title}
              </Link>
            </p>
          ))}
        </section>
      ))}
      <h2>Arcade progress</h2>
      {games.state}
      {games.rows.map((g) => (
        <p key={g.game_id}>
          {g.learning_games?.title} · best {g.best_score} · {g.attempts}{" "}
          attempts {g.completed_at ? " · completed" : ""}
        </p>
      ))}
      <h2>Announcements</h2>
      <Notices compact />
    </>
  );
}
