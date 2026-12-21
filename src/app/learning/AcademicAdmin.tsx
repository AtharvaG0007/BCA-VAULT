import { useState } from "react";
import { Link } from "react-router";
import { adminSupabase as db } from "@/lib/supabase/client";
import { run, empty, Filters, Pager, Row, useRows } from "./shared";
import { toast } from "sonner";
import "./study.css";
const tables: Record<string, string> = {
  semesters: "Semesters",
  subjects: "Subjects",
  units: "Units",
  topics: "Topics",
  notes: "Resources & papers",
  study_questions: "Questions & viva",
  learning_games: "Games",
  activity_logs: "Monitoring",
};
export default function AcademicAdmin() {
  const [table, select] = useState("subjects"),
    [f, change] = useState(empty),
    [edit, setEdit] = useState<Row>({}),
    [page, set] = useState(0),
    [busy, wait] = useState(false),
    [version, refresh] = useState(0);
  const sem = table === "semesters",
    notes = table === "notes",
    questions = table === "study_questions",
    games = table === "learning_games",
    logs = table === "activity_logs";
  const key = sem ? "number" : "id";
  const { rows, state, reload } = useRows([table, f, page], (signal) => {
    let q = db.from(table).select("*");
    if (f.semester && ["subjects", "notes", "learning_games"].includes(table))
      q = q.eq("semester", f.semester);
    if (f.subjectId && ["units", "topics", "notes"].includes(table))
      q = q.eq("subject_id", f.subjectId);
    if (f.unitId && ["topics", "notes"].includes(table))
      q = q.eq("unit_id", f.unitId);
    if (f.topicId && (questions || notes)) q = q.eq("topic_id", f.topicId);
    if (logs)
      q = q.in("action", [
        "ai_learning_question",
        "ai_unavailable",
        "application_error",
      ]);
    return q
      .order(logs ? "created_at" : table === "units" ? "unit_number" : key, {
        ascending: !logs,
      })
      .range(page * 20, page * 20 + 19)
      .abortSignal(signal);
  });
  const metrics = useRows([table, version], async (signal) => {
    if (!logs) return { data: [], error: null };
    const { data, error } = await db
      .rpc("academic_metrics")
      .abortSignal(signal);
    return {
      data: Object.entries(data || {}).map(([title, value]) => ({
        title,
        value,
      })),
      error,
    };
  });
  const papers = useRows([f.subjectId, version], (s) =>
    db
      .from("notes")
      .select("id,title,paper_year")
      .eq("resource_type", "paper")
      .eq("verified", true)
      .eq("subject_id", f.subjectId || "00000000-0000-0000-0000-000000000000")
      .limit(100)
      .abortSignal(s),
  );
  function input(name: string, label: string, required = true, type = "text") {
    return (
      <label>
        {label}
        <input
          name={name}
          type={type}
          required={required}
          defaultValue={edit[name] ?? ""}
        />
      </label>
    );
  }
  function area(name: string, label: string, required = false) {
    return (
      <label>
        {label}
        <textarea
          name={name}
          defaultValue={edit[name] || ""}
          required={required}
        />
      </label>
    );
  }
  function options(name: string, label: string, values: string[]) {
    return (
      <label>
        {label}
        <select name={name} defaultValue={edit[name] || values[0]}>
          {values.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </label>
    );
  }
  async function save(form: HTMLFormElement) {
    wait(true);
    try {
      const data = new FormData(form),
        values: Row = Object.fromEntries(data);
      if (sem || notes) values.verified = data.has("verified");
      if (games || notes || questions) values.published = data.has("published");
      if (!edit[key]) {
        if (["subjects", "notes"].includes(table) && !f.semester)
          throw Error("Select a semester.");
        if (table === "subjects") values.semester = f.semester;
        if (["units", "topics"].includes(table)) {
          if (!f.subjectId) throw Error("Select a subject.");
          values.subject_id = f.subjectId;
        }
        if (table === "topics") {
          if (!f.unitId) throw Error("Select a unit.");
          values.unit_id = f.unitId;
        }
      }
      if (questions) {
        values.topic_id = f.topicId || edit.topic_id;
        if (!values.topic_id) throw Error("Select a topic.");
        values.paper_id = values.paper_id || null;
        values.choices =
          values.kind === "mcq"
            ? String(values.choices)
                .split("\n")
                .map((v) => v.trim())
                .filter(Boolean)
            : null;
        if (values.choices && !values.choices.includes(values.answer))
          throw Error("Answer must match a choice.");
      }
      if (notes) {
        values.paper_year = Number(values.paper_year) || null;
        values.status = values.published ? "published" : "draft";
        if (f.topicId) {
          Object.assign(values, {
            semester: f.semester,
            subject_id: f.subjectId,
            unit_id: f.unitId,
            topic_id: f.topicId,
          });
        }
        if (!values.topic_id && !edit.topic_id)
          throw Error("Select a topic before saving.");
        const file = data.get("pdf") as File;
        delete values.pdf;
        if (values.verified && !String(values.source).trim())
          throw Error("Enter a source for verified materials.");
        if (
          values.verified &&
          values.resource_type === "paper" &&
          (!values.paper_year ||
            values.paper_year < 1900 ||
            values.paper_year > new Date().getFullYear())
        )
          throw Error("Enter the year of the verified paper.");
        if (file.size) {
          if (
            file.size > 25 * 1024 * 1024 ||
            file.type !== "application/pdf" ||
            (await file.slice(0, 5).text()) !== "%PDF-"
          )
            throw Error("Choose a valid PDF up to 25 MB.");
          values.storage_path = "academic/" + crypto.randomUUID() + ".pdf";
          values.storage_bucket = "bca-notes";
          values.file_bytes = file.size;
          const { error } = await db.storage
            .from("bca-notes")
            .upload(values.storage_path, file);
          if (error) throw error;
        }
      }
      const q = edit[key]
        ? db.from(table).update(values).eq(key, edit[key])
        : db.from(table).insert(values);
      const { error } = await q.select(key).single();
      if (error) throw error;
      toast.success("Saved");
      setEdit({});
      refresh(version + 1);
      reload();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <main className="vault">
      <div className="row">
        <Link to="/admin/dashboard">Administration</Link>
        <Link to="/admin/notices">Announcements</Link>
      </div>
      <h1>Academic management</h1>
      <div className="row">
        {Object.entries(tables).map(([t, label]) => (
          <button
            key={t}
            aria-pressed={t === table}
            onClick={() => {
              select(t);
              setEdit({});
              set(0);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <Filters
        admin
        version={version}
        f={f}
        change={(s) => {
          if (!notes && !questions) setEdit({});
          change(s);
          set(0);
        }}
      />
      {!logs && (!games || edit[key]) && (
        <form
          key={table + (edit[key] || "new") + version}
          onSubmit={(e) => {
            e.preventDefault();
            void save(e.currentTarget);
          }}
        >
          <h2>
            {edit[key] ? "Edit" : "Add"} · {tables[table]}
          </h2>
          {sem && !edit[key] && (
            <label>
              Semester number
              <input name="number" type="number" min={1} max={6} required />
            </label>
          )}
          {!questions && input("title", "Title")}
          {table === "subjects" && input("code", "Official code")}
          {table === "units" &&
            input("unit_number", "Unit order", true, "number")}
          {!questions &&
            !sem &&
            area(
              "description",
              notes
                ? "Description"
                : games
                  ? "Instructions"
                  : "Learning objectives",
            )}
          {!games &&
            !notes &&
            !sem &&
            !questions &&
            options("status", "Status", [
              "draft",
              "review",
              "published",
              "archived",
            ])}
          {(sem || notes || questions) && input("source", "Source", false)}
          {notes && (
            <>
              {options("resource_type", "Resource type", [
                "note",
                "paper",
                "revision",
                "practical",
              ])}
              {input("paper_year", "Paper year", false, "number")}
              <label>
                PDF · maximum 25 MB
                <input
                  type="file"
                  name="pdf"
                  accept="application/pdf"
                  required={!edit.id}
                />
              </label>
            </>
          )}
          {questions && (
            <>
              {options("kind", "Format", [
                "short",
                "long",
                "mcq",
                "viva",
                "practical",
                "output",
                "flashcard",
              ])}
              {area("prompt", "Question", true)}
              <label>
                Choices · one per line
                <textarea
                  name="choices"
                  defaultValue={edit.choices?.join("\n")}
                />
              </label>
              {area("answer", "Answer", true)}
              {area("explanation", "Explanation")}
              <label>
                Verified paper
                <select name="paper_id" defaultValue={edit.paper_id || ""}>
                  <option value="">Original practice</option>
                  {edit.paper_id &&
                    !papers.rows.some((p) => p.id === edit.paper_id) && (
                      <option value={edit.paper_id}>Current paper</option>
                    )}
                  {papers.rows.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title} · {p.paper_year}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}
          {(sem || notes) && (
            <label>
              <input
                name="verified"
                type="checkbox"
                defaultChecked={edit.verified}
              />{" "}
              Verified against source
            </label>
          )}
          {(games || notes || questions) && (
            <label>
              <input
                name="published"
                type="checkbox"
                defaultChecked={edit.published}
              />{" "}
              Published
            </label>
          )}
          <div className="row">
            <button disabled={busy}>Save</button>
            <button
              type="button"
              onClick={() => {
                setEdit({});
                refresh(version + 1);
              }}
            >
              Clear
            </button>
          </div>
        </form>
      )}
      {logs && (
        <section>
          {metrics.rows.map((m) => (
            <p key={m.title}>
              {m.title} · {m.value}
            </p>
          ))}
        </section>
      )}
      <h2>{tables[table]}</h2>
      {state}
      {rows.map((r) => (
        <article className="entry" key={r[key]}>
          <small>
            {logs
              ? new Date(r.created_at).toLocaleString()
              : r.status || (r.published ? "Published" : "Draft")}
          </small>
          <h3>
            {r.unit_number && r.unit_number + ". "}
            {r.title || r.prompt || r.action}
          </h3>
          <p>{r.description || r.explanation}</p>
          {!logs && (
            <div className="row">
              <button
                onClick={() => {
                  setEdit(r);
                  window.scrollTo(0, 0);
                }}
              >
                Edit
              </button>
              {table === "units" &&
                [-1, 1].map((direction) => (
                  <button
                    key={direction}
                    onClick={() =>
                      void run(
                        db.rpc("move_unit", { unit: r.id, direction }),
                        () => {
                          reload();
                          refresh(version + 1);
                        },
                      )
                    }
                  >
                    {direction < 0 ? "Move up" : "Move down"}
                  </button>
                ))}
              <details>
                <summary>Preview</summary>
                <h2>{r.title || r.prompt}</h2>
                <p>{r.description || r.answer || r.source}</p>
                {notes && (
                  <button
                    onClick={async () => {
                      const { data, error } = await db.storage
                        .from(r.storage_bucket)
                        .createSignedUrl(r.storage_path, 120);
                      if (error) toast.error(error.message);
                      else window.open(data.signedUrl, "_blank", "noopener");
                    }}
                  >
                    Open PDF
                  </button>
                )}
              </details>
            </div>
          )}
        </article>
      ))}
      <Pager page={page} set={set} more={rows.length === 20} />
    </main>
  );
}
