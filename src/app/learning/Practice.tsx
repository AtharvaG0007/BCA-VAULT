import { Trace } from "./Trace";
import { useEffect, useState } from "react";
import { supabase as db } from "@/lib/supabase/client";
import { Row, run, Scope, useRows, Pager } from "./shared";
import { Link } from "react-router";
import { toast } from "sonner";
type Props = { page: string; f: Scope; id: string };
export default function Practice(props: Props) {
  switch (props.page) {
    case "planner":
      return <Planner {...props} />;
    case "arcade":
      return <Arcade />;
    case "cards":
      return <Cards {...props} />;
    case "assistant":
      return <Tutor {...props} />;
    case "insights":
      return <Insights {...props} />;
    default:
      return <Questions {...props} />;
  }
}
function Planner({ f }: Props) {
  const [page, set] = useState(0);
  const { rows, state, reload } = useRows(page, (s) => {
    let q = db.from("study_tasks").select("*,subjects(title,semester)");
    if (f.subjectId) q = q.eq("subject_id", f.subjectId);
    return q
      .order("done")
      .order("deadline")
      .range(page * 20, page * 20 + 19)
      .abortSignal(s);
  });
  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          void run(
            db
              .from("study_tasks")
              .insert({
                ...Object.fromEntries(new FormData(form)),
                subject_id: f.subjectId || null,
              }),
            () => {
              form.reset();
              set(0);
              reload();
            },
          );
        }}
      >
        <label>
          Study task
          <input
            name="title"
            required
            maxLength={240}
            placeholder="Trace a recursive function"
          />
        </label>
        <label>
          Deadline
          <input type="date" name="deadline" required />
        </label>
        <button>Add task</button>
      </form>
      <p>{state}</p>
      {rows.map((t) => (
        <label className="entry" key={t.id}>
          <input
            type="checkbox"
            checked={t.done}
            onChange={() =>
              void run(
                db.from("study_tasks").update({ done: !t.done }).eq("id", t.id),
                reload,
              )
            }
          />{" "}
          {t.title} · {t.subjects?.title} · {t.deadline}
        </label>
      ))}
      <Pager page={page} set={set} more={rows.length === 20} />
    </>
  );
}
function Arcade() {
  const { rows, state } = useRows("", (s) =>
    db
      .from("learning_games")
      .select("id,title,description")
      .eq("published", true)
      .order("title")
      .limit(30)
      .abortSignal(s),
  );
  const [game, pick] = useState(""),
    [level, select] = useState(1),
    [result, show] = useState<Row>(),
    [busy, wait] = useState(false),
    [answer, type] = useState("");
  const task = useRows([game, level], (s) =>
    db
      .from("game_tasks")
      .select("task")
      .eq("game_id", game)
      .eq("level", level)
      .abortSignal(s),
  );
  const progress = useRows(game, (s) =>
    db
      .from("student_game_progress")
      .select("*")
      .eq("game_id", game)
      .abortSignal(s),
  );
  function restart() {
    type("");
    show(undefined);
  }
  if (!game)
    return (
      <>
        {state}
        {rows.map((g) => (
          <article className="entry" key={g.id}>
            <h2>{g.title}</h2>
            <p>{g.description}</p>
            <button onClick={() => pick(g.id)}>Play {g.title}</button>
          </article>
        ))}
      </>
    );
  return (
    <>
      <h2>{rows.find((g) => g.id === game)?.title}</h2>
      <div className="row">
        <button
          disabled={busy}
          onClick={() => {
            restart();
            pick("");
            select(1);
          }}
        >
          All games
        </button>
        <select
          aria-label="Difficulty"
          disabled={busy}
          value={level}
          onChange={(e) => {
            select(+e.target.value);
            restart();
          }}
        >
          {["Beginner", "Intermediate", "Advanced"].map((l, i) => (
            <option key={l} value={i + 1}>
              {l}
            </option>
          ))}
        </select>
      </div>
      <p>
        Work through the trace and enter the exact result. Earn {level * 100}{" "}
        points for a correct answer. Solve all three levels to finish.
      </p>
      {progress.rows.map((p) => (
        <small key={p.game_id}>
          Best {p.best_score} · {p.attempts} attempts{" "}
          {p.completed_at ? " · Complete" : ""}
        </small>
      ))}
      {task.state}
      {task.rows[0] && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            wait(true);
            await run(
              db.rpc("submit_game", {
                p_game: game,
                p_level: level,
                p_answer: answer.trim(),
              }),
              (r) => {
                show(r);
                progress.reload();
              },
            );
            wait(false);
          }}
        >
          <p>{task.rows[0].task}</p>
          {!result && (
            <Trace
              key={game + level}
              game={game}
              level={level}
              answer={answer}
              type={type}
            />
          )}
          <label>
            Your result
            <input
              required
              maxLength={120}
              disabled={busy || !!result}
              value={answer}
              onChange={(e) => type(e.target.value)}
              autoComplete="off"
            />
          </label>
          <button disabled={busy || !!result}>Check answer</button>
        </form>
      )}
      {result && (
        <section role="status">
          <h2>
            {result.score
              ? "Correct · " + result.score + " points"
              : "Answer · " + result.answer}
          </h2>
          <p>{result.reason}</p>
          <div className="row">
            <button onClick={restart}>Restart</button>
            {level < 3 && (
              <button
                onClick={() => {
                  restart();
                  select(level + 1);
                }}
              >
                Next level
              </button>
            )}
          </div>
        </section>
      )}
    </>
  );
}
function scopeQuery(q: any, f: Scope) {
  if (f.semester) q = q.eq("topics.subjects.semester", f.semester);
  if (f.subjectId) q = q.eq("topics.subject_id", f.subjectId);
  if (f.unitId) q = q.eq("topics.unit_id", f.unitId);
  if (f.topicId) q = q.eq("topic_id", f.topicId);
  return q;
}
const relation =
  "topics!inner(title,unit_id,subject_id,subjects!inner(title,semester))";
function Cards({ f, id }: Props) {
  const [reveal, flip] = useState(false),
    [all, toggle] = useState(false),
    [index, pick] = useState(0);
  const { rows, state, reload } = useRows(all, (s) => {
    let q = scopeQuery(db.from("study_cards").select("*, " + relation), f);
    if (id) q = q.eq("id", id);
    else if (!all) q = q.lte("due", new Date().toISOString());
    return q.order("due").limit(50).abortSignal(s);
  });
  const card = rows[index % rows.length];
  const history = useRows(
    rows.map((r) => r.due),
    (s) =>
      db
        .from("study_reviews")
        .select("known,created_at,study_cards(front)")
        .order("created_at", { ascending: false })
        .limit(10)
        .abortSignal(s),
  );
  return (
    <>
      <p>
        Choose a topic to add a card. Known cards return after one day, then six
        days, then at increasing intervals. Missed cards return in ten minutes.
      </p>
      {f.topicId && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            void run(
              db
                .from("study_cards")
                .insert({
                  ...Object.fromEntries(new FormData(form)),
                  topic_id: f.topicId,
                }),
              () => {
                form.reset();
                reload();
              },
            );
          }}
        >
          <label>
            Front
            <input required name="front" maxLength={1000} />
          </label>
          <label>
            Back
            <textarea required name="back" maxLength={4000} />
          </label>
          <button>Add flashcard</button>
        </form>
      )}
      <div className="row">
        <button
          onClick={() => {
            toggle(!all);
            flip(false);
          }}
        >
          {all ? "Only due cards" : "Include future cards"}
        </button>
        <button
          disabled={!rows.length}
          onClick={() => {
            pick(Math.floor(Math.random() * rows.length));
            flip(false);
          }}
        >
          Shuffle
        </button>
      </div>
      {state}
      {card && (
        <article className="entry">
          <small>
            {card.topics.subjects.title} · {card.topics.title} · Due{" "}
            {new Date(card.due).toLocaleString()}
          </small>
          <h2>{card.front}</h2>
          {reveal ? (
            <>
              <p>{card.back}</p>
              <div className="row">
                {[false, true].map((known) => (
                  <button
                    key={String(known)}
                    onClick={() =>
                      void run(
                        db
                          .from("study_reviews")
                          .insert({ card_id: card.id, known }),
                        () => {
                          flip(false);
                          reload();
                          toast.success("Review saved");
                        },
                      )
                    }
                  >
                    {known ? "Known" : "Needs revision"}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <button onClick={() => flip(true)}>Show answer</button>
          )}
        </article>
      )}
      <h2>Recent reviews</h2>
      {history.state}
      {history.rows.map((r, i) => (
        <p key={i}>
          {new Date(r.created_at).toLocaleDateString()} · {r.study_cards?.front}{" "}
          · {r.known ? "Known" : "Revisit"}
        </p>
      ))}
    </>
  );
}
function Questions({ page, f, id }: Props) {
  const viva = page === "viva";
  const kinds = viva
    ? ["viva", "practical", "output"]
    : ["short", "long", "mcq", "flashcard"];
  const [kind, choose] = useState(""),
    [offset, set] = useState(0),
    [i, next] = useState(0),
    [answer, type] = useState(""),
    [reveal, flip] = useState(false),
    [end, time] = useState(0),
    [now, tick] = useState(Date.now()),
    [score, mark] = useState(0);
  const { rows, state } = useRows([offset, kind], (s) => {
    let q = scopeQuery(
      db
        .from("study_questions")
        .select("*,notes(title,paper_year)," + relation),
      f,
    );
    if (id) q = q.eq("id", id);
    else q = q.in("kind", kind ? [kind] : kinds);
    return q
      .order("id")
      .range(offset * 10, offset * 10 + 9)
      .abortSignal(s);
  });
  useEffect(() => {
    if (!end) return;
    const interval = setInterval(() => tick(Date.now()), 500);
    return () => clearInterval(interval);
  }, [end]);
  function reset() {
    next(0);
    flip(false);
    type("");
    mark(0);
    time(0);
  }
  const q = rows[i],
    expired = !!end && now >= end;
  function record(correct: boolean) {
    void run(
      db.from("study_results").insert({ question_id: q.id, correct }),
      () => {
        if (correct) mark(score + 1);
        next(i + 1);
        flip(false);
        type("");
      },
    );
  }
  return (
    <>
      <div className="row">
        <select
          aria-label="Question type"
          value={kind}
          onChange={(e) => {
            reset();
            set(0);
            choose(e.target.value);
          }}
        >
          <option value="">All questions</option>
          {kinds.map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        {!end && rows.length > 0 && (
          <button
            onClick={() => {
              reset();
              tick(Date.now());
              time(Date.now() + rows.length * 90000);
            }}
          >
            Timed {viva ? "mock viva" : "practice"} · 90 s per item
          </button>
        )}
        {end > 0 && !expired && q && (
          <strong>{Math.ceil((end - now) / 1000)} s left</strong>
        )}
      </div>
      {state}
      {rows.length > 0 &&
        (expired || !q ? (
          <>
            <h2>
              {expired ? "Time is up" : "Session complete"} · {score}/
              {rows.length}
            </h2>
            <button onClick={reset}>Try again</button>
          </>
        ) : (
          <article className="entry">
            <small>
              {i + 1} / {rows.length} · {q.topics.title} ·{" "}
              {q.notes
                ? "Verified paper · " + q.notes.title + " " + q.notes.paper_year
                : "Practice · " + q.kind}
            </small>
            <h2>{q.prompt}</h2>
            {q.kind === "mcq" ? (
              q.choices.map((c: string) => (
                <label className="entry" key={c}>
                  <input
                    type="radio"
                    name="choice"
                    checked={c === answer}
                    disabled={reveal}
                    onChange={() => type(c)}
                  />{" "}
                  {c}
                </label>
              ))
            ) : (
              <textarea
                aria-label="Your answer"
                placeholder="Write your response or practise aloud"
                value={answer}
                onChange={(e) => type(e.target.value)}
                disabled={reveal}
              />
            )}
            {!reveal ? (
              <button
                disabled={q.kind === "mcq" && !answer}
                onClick={() => flip(true)}
              >
                Check response
              </button>
            ) : (
              <>
                <h3>Model answer</h3>
                <p>{q.answer}</p>
                <p>{q.explanation}</p>
                {q.kind === "mcq" || q.kind === "output" ? (
                  <button onClick={() => record(answer.trim() === q.answer)}>
                    {answer.trim() === q.answer ? "Correct" : "Incorrect"} ·
                    Continue
                  </button>
                ) : (
                  <div className="row">
                    Self-assess
                    <button onClick={() => record(false)}>Review again</button>
                    <button onClick={() => record(true)}>Understood</button>
                  </div>
                )}
                <button
                  onClick={() =>
                    void run(
                      db
                        .from("study_cards")
                        .insert({
                          topic_id: q.topic_id,
                          front: q.prompt,
                          back: q.answer,
                        }),
                      () => toast.success("Saved to flashcards"),
                    )
                  }
                >
                  Save flashcard
                </button>
              </>
            )}
          </article>
        ))}
      <Pager
        page={offset}
        set={(n) => {
          reset();
          set(n);
        }}
        more={rows.length === 10}
      />
      <Link to="/pyq">Previous papers</Link>
    </>
  );
}
function Insights({ f }: Props) {
  const { rows, state } = useRows(f, (s) => {
    let q = db
      .from("exam_insights")
      .select("*")
      .eq("subject_id", f.subjectId || "00000000-0000-0000-0000-000000000000");
    if (f.unitId) q = q.eq("unit_id", f.unitId);
    if (f.topicId) q = q.eq("topic_id", f.topicId);
    return q
      .order("appearances", { ascending: false })
      .limit(100)
      .abortSignal(s);
  });
  return (
    <>
      <p>
        Choose a subject. Each row counts distinct verified papers containing
        that topic and question type. Use this history for revision. It cannot
        predict future papers.
      </p>
      <Link to="/pyq">Browse papers</Link>
      {f.subjectId && (
        <>
          <p>{state}</p>
          {rows.map((r, i) => (
            <article key={i} className="entry">
              <small>
                {r.unit_title} · {r.kind}
              </small>
              <h2>{r.title}</h2>
              <p>
                {r.questions} questions in {r.appearances} of{" "}
                {r.papers_analysed} papers · Years analysed {r.years.join(", ")}
              </p>
            </article>
          ))}
        </>
      )}
    </>
  );
}
function Tutor({ f }: Props) {
  const [history, update] = useState<Row[]>([]),
    [text, type] = useState(""),
    [busy, wait] = useState(false);
  return (
    <>
      <p>
        Choose a topic above for context. AI explanations and suggested practice
        can contain errors. Check official material in the library.
      </p>
      <div className="row">
        {[
          "Explain step by step",
          "Debug this code",
          "Give an example",
          "Test my understanding",
          "Generate practice questions",
          "Mock viva",
          "Make flashcards",
          "Summarise for revision",
          "Plan my week",
          "Explain this past question",
        ].map((t) => (
          <button key={t} onClick={() => type(t + ": ")}>
            {t}
          </button>
        ))}
      </div>
      {history.map((m, i) => (
        <article className="entry" key={i}>
          <small>{m.label}</small>
          <p>{m.content}</p>
        </article>
      ))}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!text.trim()) return;
          wait(true);
          const { data, error } = await db.functions.invoke(
            "student-learning-chat",
            { body: { ...f, message: text, history: history.slice(-8) } },
          );
          const fallback =
            error?.context?.status === 429
              ? "Request limit reached. Wait a few minutes before retrying."
              : "Tutor unavailable. Write a definition, trace a small example and check your explanation against your notes.";
          update([
            ...history,
            { role: "user", label: "You", content: text },
            {
              role: "model",
              label:
                data?.reply && !data.aiUnavailable
                  ? "AI explanation"
                  : "Study guide",
              content: data?.reply || fallback,
            },
          ]);
          type("");
          wait(false);
        }}
      >
        <label>
          Question
          <textarea
            required
            value={text}
            maxLength={1500}
            onChange={(e) => type(e.target.value)}
          />
        </label>
        <button disabled={busy}>{busy ? "Working…" : "Ask tutor"}</button>
      </form>
      <Link to="/app/exam">Practise without AI</Link>
    </>
  );
}
